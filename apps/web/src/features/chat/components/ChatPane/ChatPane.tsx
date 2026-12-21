import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Avatar, ConfirmDialog, IconButton, cn } from "@chat/ui";
import type { Conversation, Message } from "@chat/domain";
import { MessageBubble } from "./MessageBubble";
import { TypingIndicator } from "./TypingIndicator";
import { Composer } from "./Composer";
import { NewMessagesPill } from "./NewMessagesPill";
import { ChatSearchField, ChatSearchResults } from "./ChatSearch";
import { ChatPaneSkeleton, OlderMessagesSkeleton } from "./ChatPaneSkeleton";
import { formatDay, isSameDay } from "../../utils/time";
import { useAuthStore } from "@/stores/auth";
import { LoadError } from "../LoadError";
import type { MessageFlash } from "../../hooks/useJumpToMessage";


interface ChatPaneProps {
  conversation: Conversation;
  messages: Message[];
  typing?: boolean;
  online?: boolean;
  isLoading?: boolean;
  hasOlder?: boolean;
  isLoadingOlder?: boolean;
  onLoadOlder?: () => void;
  hasNewer?: boolean;
  isLoadingNewer?: boolean;
  newerError?: boolean;
  onLoadNewer?: () => void;
  flash?: MessageFlash | null;
  latestKey?: number;
  settling?: boolean;
  onSettled?: () => void;
  onJumpTo?: (messageId: string) => void;
  onJumpToLatest?: () => void;
  onBottomVisibleChange?: (visible: boolean) => void;
  onSend: (text: string, file: File | null) => void | Promise<unknown>;
  onDraftChange?: (text: string) => void;
  uploadProgress?: number | null;
  editingHasAttachment?: boolean;
  onEditMessage?: (msg: Message) => void;
  onDeleteMessage?: (msg: Message) => void;
  replyingTo?: Message | null;
  onReply?: (msg: Message) => void;
  onCancelReply?: () => void;
  sendDisabled?: boolean;
  editingId?: string | null;
  editingDraft?: string;
  onChangeEditing?: (v: string) => void;
  onSubmitEdit?: (text: string) => void;
  onCancelEdit?: () => void;
  onDeleteConversation?: () => void;
  deleteConversationPending?: boolean;
  deleteConversationError?: string | null;
  onCloseDeleteConversation?: () => void;
  loadError?: unknown;
  olderError?: boolean;
  onRetryLoad?: () => void;
  sendRetryKey?: number;
  sendCooldown?: { remain: number; progress: number } | null;
}

export const ChatPane = ({
  conversation,
  messages,
  typing,
  online,
  isLoading,
  hasOlder,
  isLoadingOlder,
  onLoadOlder,
  hasNewer = false,
  isLoadingNewer,
  newerError,
  onLoadNewer,
  flash,
  latestKey = 0,
  settling = false,
  onSettled,
  onJumpTo,
  onJumpToLatest,
  onBottomVisibleChange,
  onSend,
  onDraftChange,
  uploadProgress,
  editingHasAttachment,
  onEditMessage,
  onDeleteMessage,
  replyingTo,
  onReply,
  onCancelReply,
  sendDisabled,
  editingId,
  editingDraft,
  onChangeEditing,
  onSubmitEdit,
  onCancelEdit,
  onDeleteConversation,
  deleteConversationPending,
  deleteConversationError,
  onCloseDeleteConversation,
  loadError,
  olderError,
  onRetryLoad,
  sendRetryKey,
  sendCooldown,
}: ChatPaneProps) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const topSentinelRef = useRef<HTMLDivElement | null>(null);
  const bottomSentinelRef = useRef<HTMLDivElement | null>(null);
  const threadRef = useRef<HTMLDivElement | null>(null);
  const atBottomRef = useRef(true);
  const lastMessageIdRef = useRef<string | undefined>(undefined);
  const currentUserId = useAuthStore((s) => s.user?.id);
  const onLoadOlderRef = useRef(onLoadOlder);
  const onLoadNewerRef = useRef(onLoadNewer);
  const onSettledRef = useRef(onSettled);
  const hasNewerRef = useRef(hasNewer);
  const onBottomVisibleChangeRef = useRef(onBottomVisibleChange);
  const [unseenSince, setUnseenSince] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Message | null>(null);
  const [confirmDeleteConversation, setConfirmDeleteConversation] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [resultsOpen, setResultsOpen] = useState(false);
  const [searchLimited, setSearchLimited] = useState(false);
  const isGroup = conversation.type === "group";
  const title = conversation.title ?? "Conversation";
  const editing = editingId != null;

  useEffect(() => {
    onLoadOlderRef.current = onLoadOlder;
    onLoadNewerRef.current = onLoadNewer;
    onSettledRef.current = onSettled;
    hasNewerRef.current = hasNewer;
    onBottomVisibleChangeRef.current = onBottomVisibleChange;
  });

  useEffect(() => {
    setPendingDelete(null);
    setConfirmDeleteConversation(false);
    setUnseenSince(null);
    setSearchOpen(false);
    setSearchQuery("");
    setResultsOpen(false);
    atBottomRef.current = true;
  }, [conversation.id]);

  const openSearch = () => {
    setSearchOpen(true);
    setResultsOpen(true);
  };

  const closeSearch = () => {
    setSearchOpen(false);
    setSearchQuery("");
    setResultsOpen(false);
  };

  const pickSearchResult = (msg: Message) => {
    setResultsOpen(false);
    onJumpTo?.(msg.id);
  };

  useEffect(() => {
    if (!flash) return;
    const el = scrollRef.current?.querySelector(`[data-message-id="${flash.id}"]`);
    el?.scrollIntoView({ block: "center", behavior: flash.smooth ? "smooth" : "auto" });
  }, [flash?.n]);

  const settleId = settling ? flash?.id : undefined;

  useEffect(() => {
    const root = scrollRef.current;
    const thread = threadRef.current;
    if (!settleId || !root || !thread) return;

    const target = () => root.querySelector(`[data-message-id="${settleId}"]`);
    const stop = () => onSettledRef.current?.();
    if (!target()) {
      stop();
      return;
    }
    const recenter = () => target()?.scrollIntoView({ block: "center", behavior: "auto" });

    const resize = new ResizeObserver(recenter);
    resize.observe(thread);
    const timer = setTimeout(stop, 1000);
    root.addEventListener("wheel", stop, { passive: true });
    root.addEventListener("touchstart", stop, { passive: true });
    root.addEventListener("pointerdown", stop);
    root.addEventListener("keydown", stop);
    return () => {
      resize.disconnect();
      clearTimeout(timer);
      root.removeEventListener("wheel", stop);
      root.removeEventListener("touchstart", stop);
      root.removeEventListener("pointerdown", stop);
      root.removeEventListener("keydown", stop);
    };
  }, [settleId]);

  useEffect(() => {
    if (latestKey > 0 && scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [latestKey]);

  const confirmDelete = () => {
    if (!pendingDelete) return;
    onDeleteMessage?.(pendingDelete);
    setPendingDelete(null);
  };

  useLayoutEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [conversation.id, isLoading]);

  useLayoutEffect(() => {
    const last = messages[messages.length - 1];
    const prevLastId = lastMessageIdRef.current;
    const appended =
      prevLastId !== undefined &&
      last?.id !== prevLastId &&
      messages[messages.length - 2]?.id === prevLastId;
    lastMessageIdRef.current = last?.id;
    if (!appended || !last) return;
    if (last.sender?.id === currentUserId) {
      if (scrollRef.current) scrollRef.current.scrollTop = 0;
    } else if (!atBottomRef.current) {
      setUnseenSince((since) => since ?? last.createdAt);
    }
  }, [messages, currentUserId]);

  useEffect(() => {
    const root = scrollRef.current;
    const sentinel = bottomSentinelRef.current;
    if (!root || !sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = !!entries[entries.length - 1]?.isIntersecting && !hasNewerRef.current;
        atBottomRef.current = visible;
        if (visible) setUnseenSince(null);
        onBottomVisibleChangeRef.current?.(visible);
      },
      { root, rootMargin: "0px 0px 80px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [isLoading, conversation.id, hasNewer]);

  useEffect(() => {
    const root = scrollRef.current;
    const sentinel = bottomSentinelRef.current;
    if (!root || !sentinel || !hasNewer || isLoadingNewer || newerError || settling) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) onLoadNewerRef.current?.();
      },
      { root, rootMargin: "0px 0px 200px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasNewer, isLoadingNewer, newerError, messages.length, isLoading, settling]);

  const newCount = unseenSince
    ? messages.filter((m) => m.createdAt >= unseenSince && m.sender?.id !== currentUserId).length
    : 0;

  const jumpToLatest = () => {
    if (hasNewer) onJumpToLatest?.();
    else scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  useEffect(() => {
    const root = scrollRef.current;
    const sentinel = topSentinelRef.current;
    if (!root || !sentinel || !hasOlder || isLoadingOlder || olderError || settling) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) onLoadOlderRef.current?.();
      },
      { root, rootMargin: "200px 0px 0px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasOlder, isLoadingOlder, olderError, messages.length, isLoading, settling]);

  const placeholder = editing
    ? "Edit message…"
    : `Message ${isGroup ? title : title.split(" ")[0]}…`;

  return (
    <section className="wh-chat">
      <header className="wh-chat-hd">
        <div className="wh-chat-hd-left">
          <Avatar
            size={36}
            name={title}
            src={conversation.avatar?.small}
            seed={conversation.id}
            group={isGroup}
            online={online}
          />
          <div>
            <div className="wh-chat-name">{title}</div>
            <div className="wh-chat-sub">
              {isGroup
                ? `${conversation.participants.length} members`
                : conversation.userTag
                  ? `@${conversation.userTag}`
                  : "Direct message"}
            </div>
          </div>
        </div>
        <div className="wh-chat-hd-right">
          {searchOpen ? (
            <ChatSearchField
              value={searchQuery}
              onChange={(v) => {
                setSearchQuery(v);
                setResultsOpen(true);
              }}
              onFocus={() => setResultsOpen(true)}
              onClose={closeSearch}
              limited={searchLimited}
            />
          ) : (
            <IconButton icon="search" label="Search in chat" onClick={openSearch} />
          )}
          <IconButton
            icon="trash"
            label="Delete conversation"
            variant="danger"
            onClick={() => setConfirmDeleteConversation(true)}
          />
        </div>
      </header>

      {isLoading ? (
        <ChatPaneSkeleton />
      ) : (
        <div className="wh-chat-main">
          <div
            className="wh-chat-scroll wh-chat-scroll--thread"
            ref={scrollRef}
            onPointerDown={() => setResultsOpen(false)}
          >
            {loadError != null && messages.length === 0 && (
              <LoadError title="Couldn't load messages" error={loadError} onRetry={onRetryLoad} />
            )}
            <div className="wh-chat-thread" ref={threadRef}>
              <div ref={topSentinelRef} aria-hidden="true" />
              {isLoadingOlder && <OlderMessagesSkeleton />}
              {olderError && (
                <LoadError compact title="Couldn't load older messages" onRetry={onLoadOlder} />
              )}
              {messages.map((m, i) => {
                const prev = messages[i - 1];
                const next = messages[i + 1];
                const startsDay = !prev || !isSameDay(prev.createdAt, m.createdAt);
                const endsDay = !next || !isSameDay(m.createdAt, next.createdAt);
                return (
                  <Fragment key={m.id}>
                    {startsDay && (
                      <div className="wh-day-sep">
                        <span>{formatDay(m.createdAt)}</span>
                      </div>
                    )}
                    <MessageBubble
                      message={m}
                      prev={startsDay ? undefined : prev}
                      next={endsDay ? undefined : next}
                      conversation={conversation}
                      flash={flash?.id === m.id}
                      onEdit={onEditMessage}
                      onDelete={setPendingDelete}
                      onReply={onReply}
                      onJumpTo={onJumpTo}
                    />
                  </Fragment>
                );
              })}
              {isLoadingNewer && <OlderMessagesSkeleton />}
              {newerError && (
                <LoadError compact title="Couldn't load newer messages" onRetry={onLoadNewer} />
              )}
              {typing && !hasNewer && <TypingIndicator conversation={conversation} />}
              <div ref={bottomSentinelRef} aria-hidden="true" />
            </div>
          </div>
          {(newCount > 0 || hasNewer) && <NewMessagesPill count={newCount} onClick={jumpToLatest} />}
          {searchOpen && resultsOpen && (
            <ChatSearchResults
              conversationId={conversation.id}
              query={searchQuery}
              onPick={pickSearchResult}
              onLimitedChange={setSearchLimited}
            />
          )}
        </div>
      )}

      {editing ? (
        <Composer
          placeholder={placeholder}
          value={editingDraft ?? ""}
          onChange={onChangeEditing}
          onSend={(t) => onSubmitEdit?.(t)}
          allowEmpty={editingHasAttachment}
          onCancel={onCancelEdit}
          submitLabel="Save"
          disabled={sendDisabled}
        />
      ) : (
        <Composer
          placeholder={placeholder}
          onSend={onSend}
          onDraftChange={onDraftChange}
          disabled={sendDisabled}
          allowAttachment
          uploadProgress={uploadProgress}
          focusKey={conversation.id}
          retryKey={sendRetryKey}
          cooldown={sendCooldown}
          replyingTo={replyingTo}
          onCancelReply={onCancelReply}
        />
      )}

      <ConfirmDialog
        open={pendingDelete != null}
        onClose={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
        title="Delete this message?"
        description="It will be removed for everyone in this chat. This can't be undone."
        confirmLabel="Delete"
      />

      <ConfirmDialog
        open={confirmDeleteConversation}
        onClose={() => {
          setConfirmDeleteConversation(false);
          onCloseDeleteConversation?.();
        }}
        onConfirm={() => onDeleteConversation?.()}
        title="Delete this conversation?"
        description="It will be removed for both of you, including all messages and files. This can't be undone."
        confirmLabel="Delete"
        pending={deleteConversationPending}
        pendingLabel="Deleting…"
        error={deleteConversationError}
      />
    </section>
  );
};

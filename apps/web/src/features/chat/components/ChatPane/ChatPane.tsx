import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Avatar, ConfirmDialog, IconButton, cn } from "@chat/ui";
import type { Conversation, Message } from "@chat/domain";
import { MessageBubble } from "./MessageBubble";
import { TypingIndicator } from "./TypingIndicator";
import { Composer } from "./Composer";
import { NewMessagesPill } from "./NewMessagesPill";
import { ChatPaneSkeleton, OlderMessagesSkeleton } from "./ChatPaneSkeleton";
import { formatDay, isSameDay } from "../../utils/time";
import { useAuthStore } from "@/stores/auth";
import { LoadError } from "../LoadError";


interface ChatPaneProps {
  conversation: Conversation;
  messages: Message[];
  typing?: boolean;
  online?: boolean;
  isLoading?: boolean;
  hasOlder?: boolean;
  isLoadingOlder?: boolean;
  onLoadOlder?: () => void;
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
  const atBottomRef = useRef(true);
  const lastMessageIdRef = useRef<string | undefined>(undefined);
  const currentUserId = useAuthStore((s) => s.user?.id);
  const onLoadOlderRef = useRef(onLoadOlder);
  const onBottomVisibleChangeRef = useRef(onBottomVisibleChange);
  const [unseenSince, setUnseenSince] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Message | null>(null);
  const [confirmDeleteConversation, setConfirmDeleteConversation] = useState(false);
  const [flashId, setFlashId] = useState<string | null>(null);
  const isGroup = conversation.type === "group";
  const title = conversation.title ?? "Conversation";
  const editing = editingId != null;

  useEffect(() => {
    onLoadOlderRef.current = onLoadOlder;
    onBottomVisibleChangeRef.current = onBottomVisibleChange;
  });

  useEffect(() => {
    setPendingDelete(null);
    setConfirmDeleteConversation(false);
    setUnseenSince(null);
    setFlashId(null);
    atBottomRef.current = true;
  }, [conversation.id]);

  useEffect(() => {
    if (!flashId) return;
    const id = setTimeout(() => setFlashId(null), 1600);
    return () => clearTimeout(id);
  }, [flashId]);

  const jumpTo = (messageId: string) => {
    const el = scrollRef.current?.querySelector(`[data-message-id="${messageId}"]`);
    if (!el) return;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    setFlashId(null);
    requestAnimationFrame(() => setFlashId(messageId));
  };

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
    const appended = lastMessageIdRef.current !== undefined && last?.id !== lastMessageIdRef.current;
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
        const visible = !!entries[entries.length - 1]?.isIntersecting;
        atBottomRef.current = visible;
        if (visible) setUnseenSince(null);
        onBottomVisibleChangeRef.current?.(visible);
      },
      { root, rootMargin: "0px 0px 80px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [isLoading, conversation.id]);

  const newCount = unseenSince
    ? messages.filter((m) => m.createdAt >= unseenSince && m.sender?.id !== currentUserId).length
    : 0;

  const jumpToLatest = () => {
    scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  useEffect(() => {
    const root = scrollRef.current;
    const sentinel = topSentinelRef.current;
    if (!root || !sentinel || !hasOlder || isLoadingOlder || olderError) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) onLoadOlderRef.current?.();
      },
      { root, rootMargin: "200px 0px 0px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasOlder, isLoadingOlder, olderError, messages.length, isLoading]);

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
          <IconButton icon="search" label="Search in chat" />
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
          <div className="wh-chat-scroll wh-chat-scroll--thread" ref={scrollRef}>
            {loadError != null && messages.length === 0 && (
              <LoadError title="Couldn't load messages" error={loadError} onRetry={onRetryLoad} />
            )}
            <div className="wh-chat-thread">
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
                      flash={flashId === m.id}
                      onEdit={onEditMessage}
                      onDelete={setPendingDelete}
                      onReply={onReply}
                      onJumpTo={jumpTo}
                    />
                  </Fragment>
                );
              })}
              {typing && <TypingIndicator conversation={conversation} />}
              <div ref={bottomSentinelRef} aria-hidden="true" />
            </div>
          </div>
          {newCount > 0 && <NewMessagesPill count={newCount} onClick={jumpToLatest} />}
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

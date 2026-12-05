import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Avatar, ConfirmDialog, IconButton } from "@chat/ui";
import type { Conversation, Message } from "@chat/domain";
import { MessageBubble } from "./MessageBubble";
import { TypingIndicator } from "./TypingIndicator";
import { Composer } from "./Composer";
import { ChatPaneSkeleton, OlderMessagesSkeleton } from "./ChatPaneSkeleton";
import { formatDay, isSameDay } from "../../utils/time";
import { useAuthStore } from "@/stores/auth";
import { LoadError } from "../LoadError";


interface ChatPaneProps {
  conversation: Conversation;
  messages: Message[];
  typing?: boolean;
  isLoading?: boolean;
  hasOlder?: boolean;
  isLoadingOlder?: boolean;
  onLoadOlder?: () => void;
  onSend: (text: string, file: File | null) => void | Promise<unknown>;
  uploadProgress?: number | null;
  editingHasAttachment?: boolean;
  onEditMessage?: (msg: Message) => void;
  onDeleteMessage?: (msg: Message) => void;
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
  isLoading,
  hasOlder,
  isLoadingOlder,
  onLoadOlder,
  onSend,
  uploadProgress,
  editingHasAttachment,
  onEditMessage,
  onDeleteMessage,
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
  const lastMessageIdRef = useRef<string | undefined>(undefined);
  const currentUserId = useAuthStore((s) => s.user?.id);
  const onLoadOlderRef = useRef(onLoadOlder);
  const [pendingDelete, setPendingDelete] = useState<Message | null>(null);
  const [confirmDeleteConversation, setConfirmDeleteConversation] = useState(false);
  const isGroup = conversation.type === "group";
  const title = conversation.title ?? "Conversation";
  const editing = editingId != null;

  useEffect(() => {
    onLoadOlderRef.current = onLoadOlder;
  });

  useEffect(() => {
    setPendingDelete(null);
    setConfirmDeleteConversation(false);
  }, [conversation.id]);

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
    if (appended && last?.sender?.id === currentUserId && scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [messages, currentUserId]);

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
                    onEdit={onEditMessage}
                    onDelete={setPendingDelete}
                  />
                </Fragment>
              );
            })}
            {typing && <TypingIndicator conversation={conversation} />}
          </div>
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
          disabled={sendDisabled}
          allowAttachment
          uploadProgress={uploadProgress}
          focusKey={conversation.id}
          retryKey={sendRetryKey}
          cooldown={sendCooldown}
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

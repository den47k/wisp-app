import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useMutation } from "@tanstack/react-query";
import type { Message, StoreMessageResponse } from "@chat/domain";
import { api } from "@/lib/api";
import { errorMessage, isNotFound, isRateLimited, rateLimitMessage } from "@/lib/errors";
import { dismissToast, pushToast, toastError } from "@/stores/toasts";
import { useConversationsStore, selectByIdentifier } from "@/stores/conversations";
import { useMessagesStore, selectAnchor, selectHasNewer, selectMessages } from "@/stores/messages";
import { useMessagesQuery } from "../hooks/useMessagesQuery";
import { useJumpToMessage } from "../hooks/useJumpToMessage";
import { usePrivateConversationQuery } from "../hooks/usePrivateConversationQuery";
import { useDocumentVisible } from "../hooks/useDocumentVisible";
import { useTypingSender } from "../hooks/useTypingSender";
import { selectIsTyping, useTypingStore } from "@/stores/typing";
import { selectIsOnline, usePresenceStore } from "@/stores/presence";
import { useAuthStore } from "@/stores/auth";
import { useCooldown, type Cooldown } from "@/hooks/useCooldown";
import { markConversationRead } from "../utils/readState";
import { ChatPane } from "./ChatPane/ChatPane";
import { ChatPaneSkeleton } from "./ChatPane/ChatPaneSkeleton";
import { LoadError } from "./LoadError";

export const ConversationPane = () => {
  const { identifier } = useParams<{ identifier: string }>();
  const conversation = useConversationsStore(selectByIdentifier(identifier));
  const ephemeralId = useConversationsStore((s) => s.ephemeral?.id);
  const byId = useConversationsStore((s) => s.byId);
  const upsertConvo = useConversationsStore((s) => s.upsert);
  const setEphemeral = useConversationsStore((s) => s.setEphemeral);
  const applyDeletedLastMessage = useConversationsStore((s) => s.applyDeletedLastMessage);
  const patchLastMessage = useConversationsStore((s) => s.patchLastMessage);
  const setActiveId = useConversationsStore((s) => s.setActiveId);
  const atBottom = useConversationsStore((s) => s.activeAtBottom);
  const setActiveAtBottom = useConversationsStore((s) => s.setActiveAtBottom);
  const listSettled = useConversationsStore((s) => s.status === "ready" || s.status === "error");

  const messages = useMessagesStore(selectMessages(conversation?.id));
  const upsertMessage = useMessagesStore((s) => s.upsertMessage);
  const removeMessage = useMessagesStore((s) => s.removeMessage);
  const removeConvo = useConversationsStore((s) => s.remove);
  const clearConversationMessages = useMessagesStore((s) => s.clearConversation);
  const navigate = useNavigate();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [editingDraft, setEditingDraft] = useState("");
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [sendRetryKey, setSendRetryKey] = useState(0);
  const sendToastRef = useRef<string | null>(null);

  const clearSendToast = () => {
    if (sendToastRef.current) dismissToast(sendToastRef.current);
    sendToastRef.current = null;
  };
  const [sendLimit, setSendLimit] = useState<Cooldown | null>(null);
  const sendCooldown = useCooldown(sendLimit, () => {
    setSendLimit(null);
    pushToast({ message: "You can send again", tone: "info", icon: "check" });
  });

  const lookupQuery = usePrivateConversationQuery(
    !conversation && listSettled && identifier ? identifier : null,
  );

  const convoId = conversation?.id ?? null;
  const isEphemeral = convoId != null && convoId === ephemeralId && !byId[convoId];

  const anchorId = useMessagesStore(selectAnchor(isEphemeral ? null : convoId));
  const hasNewer = useMessagesStore(selectHasNewer(isEphemeral ? null : convoId));
  const messagesQuery = useMessagesQuery(isEphemeral ? null : convoId, anchorId);
  const jump = useJumpToMessage(isEphemeral ? null : convoId, messages, messagesQuery);
  const isLoadingMessages =
    !isEphemeral && !!convoId && messagesQuery.isPending && messages.length === 0;

  useEffect(() => {
    setEditingId(null);
    setEditingDraft("");
    setReplyingToId(null);
    clearSendToast();
  }, [convoId]);

  const replyingTo = replyingToId ? (messages.find((m) => m.id === replyingToId) ?? null) : null;

  useEffect(() => {
    if (replyingToId && !replyingTo) setReplyingToId(null);
  }, [replyingToId, replyingTo]);

  const activeId = convoId && !isEphemeral ? convoId : null;
  const hasUnread = !!conversation?.hasUnread;
  const visible = useDocumentVisible();
  const currentUserId = useAuthStore((s) => s.user?.id);
  const typingSender = useTypingSender(activeId);
  const otherUserId = conversation?.participants.find((p) => p.id !== currentUserId)?.id;
  const otherTyping = useTypingStore(selectIsTyping(activeId, otherUserId));
  const otherOnline = usePresenceStore(selectIsOnline(activeId, otherUserId));

  useEffect(() => {
    setActiveId(activeId);
    return () => setActiveId(null);
  }, [activeId, setActiveId]);

  useEffect(() => {
    if (activeId && hasUnread && visible && atBottom) markConversationRead(activeId);
  }, [activeId, hasUnread, visible, atBottom]);

  const applySent = (
    { message, conversation: updatedConvo }: StoreMessageResponse["data"],
    { parentId }: { parentId?: string },
  ) => {
    typingSender.stop();
    if (parentId) setReplyingToId((id) => (id === parentId ? null : id));
    if (useMessagesStore.getState().newerCursorByConversation[updatedConvo.id]) jump.jumpToLatest();
    upsertMessage(updatedConvo.id, message);
    upsertConvo(updatedConvo);
    if (ephemeralId === updatedConvo.id) setEphemeral(null);
  };

  const handleSendError = (e: unknown) => {
    if (isRateLimited(e) && e.retryAfter) {
      clearSendToast();
      setSendLimit({ until: Date.now() + e.retryAfter * 1000, total: e.retryAfter * 1000 });
      return;
    }
    clearSendToast();
    sendToastRef.current = toastError(
      "Message didn't send",
      isRateLimited(e) ? rateLimitMessage(null, "messages") : errorMessage(e),
      { label: "Retry", onClick: () => setSendRetryKey((k) => k + 1) },
    );
  };

  const sendMessageMutation = useMutation({
    mutationFn: ({ content, parentId }: { content: string; parentId?: string }) =>
      api.conversations.sendMessage(convoId as string, { content, parent_id: parentId }),
    meta: { inlineError: true },
    onMutate: clearSendToast,
    onSuccess: applySent,
    onError: handleSendError,
  });

  const sendAttachmentMutation = useMutation({
    mutationFn: ({ file, caption, parentId }: { file: File; caption: string; parentId?: string }) =>
      api.conversations.sendAttachment(convoId as string, file, caption, setUploadProgress, parentId),
    meta: { inlineError: true },
    onMutate: () => {
      clearSendToast();
      setUploadProgress(0);
    },
    onSuccess: applySent,
    onError: handleSendError,
    onSettled: () => setUploadProgress(null),
  });

  const updateMessageMutation = useMutation({
    mutationFn: ({ messageId, content }: { messageId: string; content: string }) =>
      api.conversations.updateMessage(convoId as string, messageId, { content }),
    meta: { errorTitle: "Couldn't edit message" },
    onSuccess: (msg) => {
      upsertMessage(msg.conversationId, msg);
      patchLastMessage(msg.conversationId, msg);
      setEditingId(null);
      setEditingDraft("");
    },
  });

  const deleteMessageMutation = useMutation({
    mutationFn: (messageId: string) =>
      api.conversations.deleteMessage(convoId as string, messageId),
    meta: { errorTitle: "Couldn't delete message" },
    onSuccess: (res) => {
      removeMessage(res.conversationId, res.deletedId);
      if (res.wasLastMessage) {
        applyDeletedLastMessage(res.conversationId, res.newLastMessage);
      }
    },
  });

  const deleteConversationMutation = useMutation({
    mutationFn: (id: string) => api.conversations.delete(id),
    meta: { inlineError: true },
    onSuccess: (_res, id) => {
      if (ephemeralId === id) setEphemeral(null);
      removeConvo(id);
      clearConversationMessages(id);
      navigate("/", { replace: true });
    },
  });

  if (!conversation && !lookupQuery.isError) {
    return (
      <section className="wh-chat">
        <ChatPaneSkeleton />
      </section>
    );
  }

  if (!conversation) {
    return (
      <section className="wh-chat">
        <div className="wh-chat-scroll">
          {isNotFound(lookupQuery.error) ? (
            <div className="wh-day-sep">
              <span>Conversation not found</span>
            </div>
          ) : (
            <LoadError
              title="Couldn't open this chat"
              error={lookupQuery.error}
              onRetry={() => void lookupQuery.refetch()}
            />
          )}
        </div>
      </section>
    );
  }

  const loadOlder = () => {
    if (messagesQuery.hasNextPage && !messagesQuery.isFetchingNextPage) {
      void messagesQuery.fetchNextPage();
    }
  };

  const loadNewer = () => {
    if (messagesQuery.hasPreviousPage && !messagesQuery.isFetchingPreviousPage) {
      void messagesQuery.fetchPreviousPage();
    }
  };

  const handleSend = (text: string, file: File | null) => {
    const parentId = replyingToId ?? undefined;
    if (file) return sendAttachmentMutation.mutateAsync({ file, caption: text, parentId });
    return sendMessageMutation.mutateAsync({ content: text, parentId });
  };

  const editingMessage = editingId ? messages.find((m) => m.id === editingId) : undefined;

  const handleEditMessage = (msg: Message) => {
    setReplyingToId(null);
    setEditingId(msg.id);
    setEditingDraft(msg.content ?? "");
  };

  const handleDeleteMessage = (msg: Message) => {
    if (!convoId) return;
    deleteMessageMutation.mutate(msg.id);
  };

  const handleSubmitEdit = (text: string) => {
    if (!editingId) return;
    updateMessageMutation.mutate({ messageId: editingId, content: text });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditingDraft("");
  };

  const handleReply = (msg: Message) => {
    handleCancelEdit();
    setReplyingToId(msg.id);
  };

  return (
    <ChatPane
      conversation={conversation}
      messages={messages}
      typing={otherTyping}
      online={otherOnline}
      onDraftChange={typingSender.onDraftChange}
      isLoading={isLoadingMessages}
      hasOlder={messagesQuery.hasNextPage}
      isLoadingOlder={messagesQuery.isFetchingNextPage}
      onLoadOlder={loadOlder}
      hasNewer={hasNewer}
      isLoadingNewer={messagesQuery.isFetchingPreviousPage}
      newerError={messagesQuery.isFetchPreviousPageError}
      onLoadNewer={loadNewer}
      flash={jump.flash}
      latestKey={jump.latestKey}
      settling={jump.settling}
      onSettled={jump.onSettled}
      onJumpTo={jump.jumpTo}
      onJumpToLatest={jump.jumpToLatest}
      onBottomVisibleChange={setActiveAtBottom}
      onSend={handleSend}
      onEditMessage={handleEditMessage}
      onDeleteMessage={handleDeleteMessage}
      replyingTo={replyingTo}
      onReply={handleReply}
      onCancelReply={() => setReplyingToId(null)}
      sendDisabled={
        sendMessageMutation.isPending ||
        sendAttachmentMutation.isPending ||
        updateMessageMutation.isPending
      }
      uploadProgress={uploadProgress}
      editingHasAttachment={!!editingMessage?.attachment}
      editingId={editingId}
      editingDraft={editingDraft}
      onChangeEditing={setEditingDraft}
      onSubmitEdit={handleSubmitEdit}
      onCancelEdit={handleCancelEdit}
      onDeleteConversation={() => deleteConversationMutation.mutate(conversation.id)}
      deleteConversationPending={deleteConversationMutation.isPending}
      deleteConversationError={
        deleteConversationMutation.isError ? errorMessage(deleteConversationMutation.error) : null
      }
      onCloseDeleteConversation={deleteConversationMutation.reset}
      loadError={
        messagesQuery.isError &&
        !messagesQuery.isFetchNextPageError &&
        !messagesQuery.isFetchPreviousPageError
          ? messagesQuery.error
          : null
      }
      olderError={messagesQuery.isFetchNextPageError}
      onRetryLoad={() => void messagesQuery.refetch()}
      sendRetryKey={sendRetryKey}
      sendCooldown={sendCooldown}
    />
  );
};

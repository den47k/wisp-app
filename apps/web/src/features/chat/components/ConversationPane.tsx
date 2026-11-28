import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useMutation } from "@tanstack/react-query";
import type { Message, StoreMessageResponse } from "@chat/domain";
import { api } from "@/lib/api";
import { useConversationsStore, selectByIdentifier } from "@/stores/conversations";
import { useMessagesStore, selectMessages } from "@/stores/messages";
import { useMessagesQuery } from "../hooks/useMessagesQuery";
import { usePrivateConversationQuery } from "../hooks/usePrivateConversationQuery";
import { useDocumentVisible } from "../hooks/useDocumentVisible";
import { markConversationRead } from "../utils/readState";
import { ChatPane } from "./ChatPane/ChatPane";
import { ChatPaneSkeleton } from "./ChatPane/ChatPaneSkeleton";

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

  const lookupQuery = usePrivateConversationQuery(
    !conversation && listSettled && identifier ? identifier : null,
  );

  const convoId = conversation?.id ?? null;
  const isEphemeral = convoId != null && convoId === ephemeralId && !byId[convoId];

  const messagesQuery = useMessagesQuery(isEphemeral ? null : convoId);
  const isLoadingMessages =
    !isEphemeral && !!convoId && messagesQuery.isPending && messages.length === 0;

  useEffect(() => {
    setEditingId(null);
    setEditingDraft("");
  }, [convoId]);

  const activeId = convoId && !isEphemeral ? convoId : null;
  const hasUnread = !!conversation?.hasUnread;
  const visible = useDocumentVisible();

  useEffect(() => {
    setActiveId(activeId);
    return () => setActiveId(null);
  }, [activeId, setActiveId]);

  useEffect(() => {
    if (activeId && hasUnread && visible) markConversationRead(activeId);
  }, [activeId, hasUnread, visible]);

  const applySent = ({ message, conversation: updatedConvo }: StoreMessageResponse["data"]) => {
    upsertMessage(updatedConvo.id, message);
    upsertConvo(updatedConvo);
    if (ephemeralId === updatedConvo.id) setEphemeral(null);
  };

  const sendMessageMutation = useMutation({
    mutationFn: (content: string) =>
      api.conversations.sendMessage(convoId as string, { content }),
    onSuccess: applySent,
  });

  const sendAttachmentMutation = useMutation({
    mutationFn: ({ file, caption }: { file: File; caption: string }) =>
      api.conversations.sendAttachment(convoId as string, file, caption, setUploadProgress),
    onMutate: () => setUploadProgress(0),
    onSuccess: applySent,
    onSettled: () => setUploadProgress(null),
  });

  const updateMessageMutation = useMutation({
    mutationFn: ({ messageId, content }: { messageId: string; content: string }) =>
      api.conversations.updateMessage(convoId as string, messageId, { content }),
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
    onSuccess: (res) => {
      removeMessage(res.conversationId, res.deletedId);
      if (res.wasLastMessage) {
        applyDeletedLastMessage(res.conversationId, res.newLastMessage);
      }
    },
  });

  const deleteConversationMutation = useMutation({
    mutationFn: (id: string) => api.conversations.delete(id),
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
          <div className="wh-day-sep">
            <span>Conversation not found</span>
          </div>
        </div>
      </section>
    );
  }

  const loadOlder = () => {
    if (messagesQuery.hasNextPage && !messagesQuery.isFetchingNextPage) {
      void messagesQuery.fetchNextPage();
    }
  };

  const handleSend = (text: string, file: File | null) => {
    if (file) return sendAttachmentMutation.mutateAsync({ file, caption: text });
    sendMessageMutation.mutate(text);
  };

  const editingMessage = editingId ? messages.find((m) => m.id === editingId) : undefined;

  const handleEditMessage = (msg: Message) => {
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

  return (
    <ChatPane
      conversation={conversation}
      messages={messages}
      isLoading={isLoadingMessages}
      hasOlder={messagesQuery.hasNextPage}
      isLoadingOlder={messagesQuery.isFetchingNextPage}
      onLoadOlder={loadOlder}
      onSend={handleSend}
      onEditMessage={handleEditMessage}
      onDeleteMessage={handleDeleteMessage}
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
    />
  );
};

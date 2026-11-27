import { useEffect, useState } from "react";
import { useParams } from "react-router";
import { useMutation } from "@tanstack/react-query";
import type { Message } from "@chat/domain";
import { api } from "@/lib/api";
import { useConversationsStore, selectByIdentifier } from "@/stores/conversations";
import { useMessagesStore, selectMessages } from "@/stores/messages";
import { useMessagesQuery } from "../hooks/useMessagesQuery";
import { useDocumentVisible } from "../hooks/useDocumentVisible";
import { markConversationRead } from "../utils/readState";
import { ChatPane } from "./ChatPane/ChatPane";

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

  const messages = useMessagesStore(selectMessages(conversation?.id));
  const upsertMessage = useMessagesStore((s) => s.upsertMessage);
  const removeMessage = useMessagesStore((s) => s.removeMessage);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState("");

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

  const sendMutation = useMutation({
    mutationFn: (content: string) =>
      api.conversations.sendMessage(convoId as string, { content }),
    onSuccess: ({ message, conversation: updatedConvo }) => {
      upsertMessage(updatedConvo.id, message);
      upsertConvo(updatedConvo);
      if (ephemeralId === updatedConvo.id) setEphemeral(null);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ messageId, content }: { messageId: string; content: string }) =>
      api.conversations.updateMessage(convoId as string, messageId, { content }),
    onSuccess: (msg) => {
      upsertMessage(msg.conversationId, msg);
      patchLastMessage(msg.conversationId, msg);
      setEditingId(null);
      setEditingDraft("");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (messageId: string) =>
      api.conversations.deleteMessage(convoId as string, messageId),
    onSuccess: (res) => {
      removeMessage(res.conversationId, res.deletedId);
      if (res.wasLastMessage) {
        applyDeletedLastMessage(res.conversationId, res.newLastMessage);
      }
    },
  });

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

  const handleSend = (text: string) => sendMutation.mutate(text);

  const handleEditMessage = (msg: Message) => {
    setEditingId(msg.id);
    setEditingDraft(msg.content ?? "");
  };

  const handleDeleteMessage = (msg: Message) => {
    if (!convoId) return;
    deleteMutation.mutate(msg.id);
  };

  const handleSubmitEdit = (text: string) => {
    if (!editingId) return;
    updateMutation.mutate({ messageId: editingId, content: text });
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
      onSend={handleSend}
      onEditMessage={handleEditMessage}
      onDeleteMessage={handleDeleteMessage}
      sendDisabled={sendMutation.isPending || updateMutation.isPending}
      editingId={editingId}
      editingDraft={editingDraft}
      onChangeEditing={setEditingDraft}
      onSubmitEdit={handleSubmitEdit}
      onCancelEdit={handleCancelEdit}
    />
  );
};

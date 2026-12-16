import {
  ConversationCreatedPayloadSchema,
  ConversationDeletedPayloadSchema,
  MessageDeletedPayloadSchema,
  MessageEventPayloadSchema,
  RealtimeEnvelopeSchema,
  UserUpdatedPayloadSchema,
  type Conversation,
} from "@chat/domain";
import { useConversationsStore } from "@/stores/conversations";
import { useMessagesStore } from "@/stores/messages";
import { useAuthStore } from "@/stores/auth";
import { useTypingStore } from "@/stores/typing";
import { queryClient } from "@/app/query-client";
import { isReadingLatest, isViewingConversation, markConversationRead } from "../utils/readState";
import { notifyIncomingMessage } from "../utils/notify";

interface DispatchContext {
  currentUserId: string;
  onOpenConversationRemoved: () => void;
  onOpenConversation: (segment: string) => void;
}

export const handleRealtimeEvent = (raw: unknown, ctx: DispatchContext): void => {
  const envelopeParsed = RealtimeEnvelopeSchema.safeParse(raw);
  if (!envelopeParsed.success) {
    console.warn("[realtime] invalid envelope", raw, envelopeParsed.error);
    return;
  }

  const { event, data } = envelopeParsed.data;

  switch (event) {
    case "message.created": {
      const parsed = MessageEventPayloadSchema.safeParse(data);
      if (!parsed.success) return logParseError(event, parsed.error);
      const msg = parsed.data.message;
      const convoId = msg.conversationId;

      const messagesStore = useMessagesStore.getState();
      messagesStore.upsertMessage(convoId, msg);
      useTypingStore.getState().clearUser(convoId, msg.sender.id);

      const convStore = useConversationsStore.getState();
      const existing = convStore.byId[convoId];
      const fromOther = msg.sender?.id !== ctx.currentUserId;
      const viewing = isViewingConversation(convoId);
      const reading = isReadingLatest(convoId);

      if (fromOther && !viewing) {
        const segment = existing?.userTag ?? msg.sender.tag;
        notifyIncomingMessage(msg, () => ctx.onOpenConversation(segment));
      }

      if (existing) {
        const updated: Conversation = {
          ...existing,
          lastMessage: msg,
          updatedAt: msg.createdAt,
          hasUnread: (fromOther && !reading) || existing.hasUnread,
        };
        convStore.upsert(updated);
        if (fromOther && reading) markConversationRead(convoId);
      } else if (convStore.ephemeral?.id !== convoId) {
        void queryClient.invalidateQueries({ queryKey: ["conversations"] });
      }
      return;
    }

    case "message.updated": {
      const parsed = MessageEventPayloadSchema.safeParse(data);
      if (!parsed.success) return logParseError(event, parsed.error);
      const msg = parsed.data.message;
      const convoId = msg.conversationId;

      useMessagesStore.getState().upsertMessage(convoId, msg);
      useConversationsStore.getState().patchLastMessage(convoId, msg);
      return;
    }

    case "message.deleted": {
      const parsed = MessageDeletedPayloadSchema.safeParse(data);
      if (!parsed.success) return logParseError(event, parsed.error);
      const { conversationId, deletedId, wasLastMessage, newLastMessage, hasUnread } = parsed.data;

      useMessagesStore.getState().removeMessage(conversationId, deletedId);

      const convStore = useConversationsStore.getState();
      if (wasLastMessage) {
        convStore.applyDeletedLastMessage(conversationId, newLastMessage);
      }
      if (!isReadingLatest(conversationId)) {
        convStore.setHasUnread(conversationId, hasUnread);
      }
      return;
    }

    case "conversation.created": {
      const parsed = ConversationCreatedPayloadSchema.safeParse(data);
      if (!parsed.success) return logParseError(event, parsed.error);
      useConversationsStore.getState().upsert(parsed.data.conversation);
      return;
    }

    case "conversation.deleted": {
      const parsed = ConversationDeletedPayloadSchema.safeParse(data);
      if (!parsed.success) return logParseError(event, parsed.error);
      const { id } = parsed.data;
      const convStore = useConversationsStore.getState();
      const wasOpen = convStore.activeId === id || convStore.ephemeral?.id === id;
      if (convStore.ephemeral?.id === id) convStore.setEphemeral(null);
      convStore.remove(id);
      useMessagesStore.getState().clearConversation(id);
      if (wasOpen) ctx.onOpenConversationRemoved();
      return;
    }

    case "user.updated": {
      const parsed = UserUpdatedPayloadSchema.safeParse(data);
      if (!parsed.success) return logParseError(event, parsed.error);
      const { user } = parsed.data;
      useConversationsStore.getState().applyUserUpdate(user, ctx.currentUserId);
      useMessagesStore.getState().applyUserUpdate(user);
      if (user.id === ctx.currentUserId) {
        const auth = useAuthStore.getState();
        if (auth.user) {
          auth.setUser({ ...auth.user, name: user.name, tag: user.tag, avatar: user.avatar });
        }
      }
      return;
    }

    default:
      console.warn("[realtime] unknown event", event, data);
  }
};

const logParseError = (event: string, error: unknown) => {
  console.error(`[realtime] failed to parse payload for ${event}`, error);
};

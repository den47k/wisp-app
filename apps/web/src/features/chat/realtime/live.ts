import { TypingPayloadSchema, conversationIdFromLiveChannel } from "@chat/domain";
import type { RealtimeClient } from "@chat/realtime";
import { usePresenceStore } from "@/stores/presence";
import { useTypingStore } from "@/stores/typing";

export const registerLiveHandlers = (rt: RealtimeClient, currentUserId: string): (() => void) => {
  const presence = () => usePresenceStore.getState();
  const typing = () => useTypingStore.getState();

  const offEvents = rt.onServerEvents({
    subscribed: ({ channel }) => {
      const conversationId = conversationIdFromLiveChannel(channel);
      if (!conversationId) return;
      void rt
        .presence(channel)
        .then((clients) => presence().setChannel(conversationId, clients))
        .catch(() => {});
    },
    unsubscribed: ({ channel }) => {
      const conversationId = conversationIdFromLiveChannel(channel);
      if (!conversationId) return;
      presence().dropChannel(conversationId);
      typing().clearConversation(conversationId);
    },
    join: ({ channel, client, user }) => {
      const conversationId = conversationIdFromLiveChannel(channel);
      if (conversationId && client && user) presence().join(conversationId, client, user);
    },
    leave: ({ channel, client, user }) => {
      const conversationId = conversationIdFromLiveChannel(channel);
      if (!conversationId || !client) return;
      presence().leave(conversationId, client);
      if (user) typing().clearUser(conversationId, user);
    },
    publication: ({ channel, user, data }) => {
      const conversationId = conversationIdFromLiveChannel(channel);
      if (!conversationId || !user || user === currentUserId) return;
      const parsed = TypingPayloadSchema.safeParse(data);
      if (parsed.success) typing().setTyping(conversationId, user, parsed.data.typing);
    },
  });

  const offState = rt.onStateChange((state) => {
    if (state === "connected") return;
    presence().clear();
    typing().clear();
  });

  return () => {
    offEvents();
    offState();
    presence().clear();
    typing().clear();
  };
};

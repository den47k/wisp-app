import { create } from "zustand";

interface PresenceState {
  byConversation: Record<string, Record<string, string>>;
  setChannel: (conversationId: string, clients: Record<string, string>) => void;
  join: (conversationId: string, clientId: string, userId: string) => void;
  leave: (conversationId: string, clientId: string) => void;
  dropChannel: (conversationId: string) => void;
  clear: () => void;
}

export const usePresenceStore = create<PresenceState>((set) => ({
  byConversation: {},
  setChannel: (conversationId, clients) =>
    set((s) => ({ byConversation: { ...s.byConversation, [conversationId]: clients } })),
  join: (conversationId, clientId, userId) =>
    set((s) => ({
      byConversation: {
        ...s.byConversation,
        [conversationId]: { ...s.byConversation[conversationId], [clientId]: userId },
      },
    })),
  leave: (conversationId, clientId) =>
    set((s) => {
      const clients = s.byConversation[conversationId];
      if (!clients || !(clientId in clients)) return s;
      const { [clientId]: _gone, ...rest } = clients;
      return { byConversation: { ...s.byConversation, [conversationId]: rest } };
    }),
  dropChannel: (conversationId) =>
    set((s) => {
      if (!(conversationId in s.byConversation)) return s;
      const { [conversationId]: _gone, ...byConversation } = s.byConversation;
      return { byConversation };
    }),
  clear: () => set({ byConversation: {} }),
}));

export const selectIsOnline =
  (conversationId: string | null | undefined, userId: string | null | undefined) =>
  (s: PresenceState): boolean => {
    if (!conversationId || !userId) return false;
    const clients = s.byConversation[conversationId];
    return !!clients && Object.values(clients).includes(userId);
  };

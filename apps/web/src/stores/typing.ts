import { create } from "zustand";

const SHOW_FOR_MS = 6000;
const timers = new Map<string, ReturnType<typeof setTimeout>>();
const timerKey = (conversationId: string, userId: string) => `${conversationId}:${userId}`;

interface TypingState {
  byConversation: Record<string, Record<string, true>>;
  setTyping: (conversationId: string, userId: string, typing: boolean) => void;
  clearUser: (conversationId: string, userId: string) => void;
  clearConversation: (conversationId: string) => void;
  clear: () => void;
}

const stopTimer = (key: string) => {
  const timer = timers.get(key);
  if (timer) clearTimeout(timer);
  timers.delete(key);
};

export const useTypingStore = create<TypingState>((set, get) => ({
  byConversation: {},
  setTyping: (conversationId, userId, typing) => {
    if (!typing) {
      get().clearUser(conversationId, userId);
      return;
    }
    const key = timerKey(conversationId, userId);
    stopTimer(key);
    timers.set(key, setTimeout(() => get().clearUser(conversationId, userId), SHOW_FOR_MS));
    set((s) => {
      if (s.byConversation[conversationId]?.[userId]) return s;
      return {
        byConversation: {
          ...s.byConversation,
          [conversationId]: { ...s.byConversation[conversationId], [userId]: true },
        },
      };
    });
  },
  clearUser: (conversationId, userId) => {
    stopTimer(timerKey(conversationId, userId));
    set((s) => {
      const users = s.byConversation[conversationId];
      if (!users?.[userId]) return s;
      const { [userId]: _gone, ...rest } = users;
      return { byConversation: { ...s.byConversation, [conversationId]: rest } };
    });
  },
  clearConversation: (conversationId) => {
    for (const userId of Object.keys(get().byConversation[conversationId] ?? {})) {
      stopTimer(timerKey(conversationId, userId));
    }
    set((s) => {
      if (!(conversationId in s.byConversation)) return s;
      const { [conversationId]: _gone, ...byConversation } = s.byConversation;
      return { byConversation };
    });
  },
  clear: () => {
    for (const key of timers.keys()) stopTimer(key);
    set({ byConversation: {} });
  },
}));

export const selectIsTyping =
  (conversationId: string | null | undefined, userId: string | null | undefined) =>
  (s: TypingState): boolean =>
    !!conversationId && !!userId && !!s.byConversation[conversationId]?.[userId];

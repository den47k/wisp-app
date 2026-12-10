import { create } from "zustand";
import type { Message, User } from "@chat/domain";

export type MessagesStatus = "idle" | "loading" | "ready" | "error";

interface MessagesState {
  byConversation: Record<string, Message[]>;
  byId: Record<string, Message>;
  nextCursorByConversation: Record<string, string | null>;
  statusByConversation: Record<string, MessagesStatus>;
  setStatus: (conversationId: string, status: MessagesStatus) => void;
  setMessages: (conversationId: string, list: Message[], nextCursor: string | null) => void;
  prependOlder: (conversationId: string, list: Message[], nextCursor: string | null) => void;
  upsertMessage: (conversationId: string, msg: Message) => void;
  removeMessage: (conversationId: string, messageId: string) => void;
  clearConversation: (conversationId: string) => void;
  applyUserUpdate: (user: User) => void;
  clear: () => void;
}

const sortByCreatedAsc = (items: Message[]) =>
  [...items].sort((a, b) => {
    if (a.createdAt < b.createdAt) return -1;
    if (a.createdAt > b.createdAt) return 1;
    if (a.id < b.id) return -1;
    if (a.id > b.id) return 1;
    return 0;
  });

export const useMessagesStore = create<MessagesState>((set) => ({
  byConversation: {},
  byId: {},
  nextCursorByConversation: {},
  statusByConversation: {},
  setStatus: (conversationId, status) =>
    set((s) => ({
      statusByConversation: { ...s.statusByConversation, [conversationId]: status },
    })),
  setMessages: (conversationId, list, nextCursor) =>
    set((s) => {
      const sorted = sortByCreatedAsc(list);
      const byIdAdd: Record<string, Message> = { ...s.byId };
      for (const m of sorted) byIdAdd[m.id] = m;
      return {
        byConversation: { ...s.byConversation, [conversationId]: sorted },
        nextCursorByConversation: { ...s.nextCursorByConversation, [conversationId]: nextCursor },
        statusByConversation: { ...s.statusByConversation, [conversationId]: "ready" },
        byId: byIdAdd,
      };
    }),
  prependOlder: (conversationId, list, nextCursor) =>
    set((s) => {
      const existing = s.byConversation[conversationId] ?? [];
      const seen = new Set(existing.map((m) => m.id));
      const fresh = list.filter((m) => !seen.has(m.id));
      const merged = sortByCreatedAsc([...fresh, ...existing]);
      const byIdAdd: Record<string, Message> = { ...s.byId };
      for (const m of fresh) byIdAdd[m.id] = m;
      return {
        byConversation: { ...s.byConversation, [conversationId]: merged },
        nextCursorByConversation: { ...s.nextCursorByConversation, [conversationId]: nextCursor },
        byId: byIdAdd,
      };
    }),
  upsertMessage: (conversationId, msg) =>
    set((s) => {
      const existing = s.byConversation[conversationId] ?? [];
      const exists = existing.some((m) => m.id === msg.id);
      const merged = exists
        ? existing.map((m) => (m.id === msg.id ? msg : m))
        : sortByCreatedAsc([...existing, msg]);
      return {
        byConversation: { ...s.byConversation, [conversationId]: merged },
        byId: { ...s.byId, [msg.id]: msg },
      };
    }),
  removeMessage: (conversationId, messageId) =>
    set((s) => {
      const existing = s.byConversation[conversationId] ?? [];
      const next = existing.filter((m) => m.id !== messageId);
      const byIdNext = { ...s.byId };
      delete byIdNext[messageId];
      return {
        byConversation: { ...s.byConversation, [conversationId]: next },
        byId: byIdNext,
      };
    }),
  clearConversation: (conversationId) =>
    set((s) => {
      const byIdNext = { ...s.byId };
      for (const m of s.byConversation[conversationId] ?? []) delete byIdNext[m.id];
      const { [conversationId]: _list, ...byConversation } = s.byConversation;
      const { [conversationId]: _cursor, ...nextCursorByConversation } = s.nextCursorByConversation;
      const { [conversationId]: _status, ...statusByConversation } = s.statusByConversation;
      return { byConversation, nextCursorByConversation, statusByConversation, byId: byIdNext };
    }),
  applyUserUpdate: (user) =>
    set((s) => {
      let changed = false;
      const withSender = (m: Message) => (m.sender.id === user.id ? { ...m, sender: user } : m);
      const byConversation: Record<string, Message[]> = {};
      for (const [id, list] of Object.entries(s.byConversation)) {
        const touched = list.some((m) => m.sender.id === user.id);
        byConversation[id] = touched ? list.map(withSender) : list;
        if (touched) changed = true;
      }
      if (!changed) return s;
      const byId: Record<string, Message> = {};
      for (const [id, m] of Object.entries(s.byId)) byId[id] = withSender(m);
      return { byConversation, byId };
    }),
  clear: () =>
    set({
      byConversation: {},
      byId: {},
      nextCursorByConversation: {},
      statusByConversation: {},
    }),
}));

const EMPTY_MESSAGES: Message[] = [];

export const selectMessages = (conversationId: string | null | undefined) =>
  (s: MessagesState): Message[] => {
    if (!conversationId) return EMPTY_MESSAGES;
    return s.byConversation[conversationId] ?? EMPTY_MESSAGES;
  };

export const selectMessagesStatus =
  (conversationId: string | null | undefined) =>
  (s: MessagesState): MessagesStatus => {
    if (!conversationId) return "idle";
    return s.statusByConversation[conversationId] ?? "idle";
  };

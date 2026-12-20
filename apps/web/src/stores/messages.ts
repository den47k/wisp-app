import { create } from "zustand";
import type { Message, MessagePreview, User } from "@chat/domain";

export type MessagesStatus = "idle" | "loading" | "ready" | "error";

interface MessagesState {
  byConversation: Record<string, Message[]>;
  byId: Record<string, Message>;
  nextCursorByConversation: Record<string, string | null>;
  newerCursorByConversation: Record<string, string | null>;
  anchorByConversation: Record<string, string>;
  statusByConversation: Record<string, MessagesStatus>;
  setStatus: (conversationId: string, status: MessagesStatus) => void;
  setMessages: (
    conversationId: string,
    list: Message[],
    nextCursor: string | null,
    newerCursor: string | null,
  ) => void;
  prependOlder: (conversationId: string, list: Message[], nextCursor: string | null) => void;
  appendNewer: (conversationId: string, list: Message[], newerCursor: string | null) => void;
  setAnchor: (conversationId: string, messageId: string | null) => void;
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

const toPreview = (m: Message): MessagePreview => ({
  id: m.id,
  content: m.content,
  sender: m.sender,
  attachment: m.attachment,
});

const patchReplies = (
  list: Message[],
  byId: Record<string, Message>,
  parentId: string,
  replyTo: MessagePreview | null,
) => {
  if (!list.some((m) => m.parentId === parentId)) return list;
  return list.map((m) => {
    if (m.parentId !== parentId) return m;
    const next = { ...m, replyTo };
    byId[m.id] = next;
    return next;
  });
};

const mergeInto = (s: MessagesState, conversationId: string, list: Message[]) => {
  const existing = s.byConversation[conversationId] ?? [];
  const seen = new Set(existing.map((m) => m.id));
  const fresh = list.filter((m) => !seen.has(m.id));
  const byId: Record<string, Message> = { ...s.byId };
  for (const m of fresh) byId[m.id] = m;
  return {
    byConversation: { ...s.byConversation, [conversationId]: sortByCreatedAsc([...existing, ...fresh]) },
    byId,
  };
};

export const useMessagesStore = create<MessagesState>((set) => ({
  byConversation: {},
  byId: {},
  nextCursorByConversation: {},
  newerCursorByConversation: {},
  anchorByConversation: {},
  statusByConversation: {},
  setStatus: (conversationId, status) =>
    set((s) => ({
      statusByConversation: { ...s.statusByConversation, [conversationId]: status },
    })),
  setMessages: (conversationId, list, nextCursor, newerCursor) =>
    set((s) => {
      const sorted = sortByCreatedAsc(list);
      const byIdAdd: Record<string, Message> = { ...s.byId };
      for (const m of s.byConversation[conversationId] ?? []) delete byIdAdd[m.id];
      for (const m of sorted) byIdAdd[m.id] = m;
      return {
        byConversation: { ...s.byConversation, [conversationId]: sorted },
        nextCursorByConversation: { ...s.nextCursorByConversation, [conversationId]: nextCursor },
        newerCursorByConversation: { ...s.newerCursorByConversation, [conversationId]: newerCursor },
        statusByConversation: { ...s.statusByConversation, [conversationId]: "ready" },
        byId: byIdAdd,
      };
    }),
  prependOlder: (conversationId, list, nextCursor) =>
    set((s) => ({
      ...mergeInto(s, conversationId, list),
      nextCursorByConversation: { ...s.nextCursorByConversation, [conversationId]: nextCursor },
    })),
  appendNewer: (conversationId, list, newerCursor) =>
    set((s) => ({
      ...mergeInto(s, conversationId, list),
      newerCursorByConversation: { ...s.newerCursorByConversation, [conversationId]: newerCursor },
    })),
  setAnchor: (conversationId, messageId) =>
    set((s) => {
      const { [conversationId]: _prev, ...rest } = s.anchorByConversation;
      return { anchorByConversation: messageId ? { ...rest, [conversationId]: messageId } : rest };
    }),
  upsertMessage: (conversationId, msg) =>
    set((s) => {
      const existing = s.byConversation[conversationId] ?? [];
      const exists = existing.some((m) => m.id === msg.id);
      if (!exists && s.newerCursorByConversation[conversationId]) return s;
      const byId = { ...s.byId, [msg.id]: msg };
      const merged = exists
        ? patchReplies(
            existing.map((m) => (m.id === msg.id ? msg : m)),
            byId,
            msg.id,
            toPreview(msg),
          )
        : sortByCreatedAsc([...existing, msg]);
      return {
        byConversation: { ...s.byConversation, [conversationId]: merged },
        byId,
      };
    }),
  removeMessage: (conversationId, messageId) =>
    set((s) => {
      const existing = s.byConversation[conversationId] ?? [];
      const byIdNext = { ...s.byId };
      delete byIdNext[messageId];
      const next = patchReplies(
        existing.filter((m) => m.id !== messageId),
        byIdNext,
        messageId,
        null,
      );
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
      const { [conversationId]: _newer, ...newerCursorByConversation } = s.newerCursorByConversation;
      const { [conversationId]: _anchor, ...anchorByConversation } = s.anchorByConversation;
      const { [conversationId]: _status, ...statusByConversation } = s.statusByConversation;
      return {
        byConversation,
        nextCursorByConversation,
        newerCursorByConversation,
        anchorByConversation,
        statusByConversation,
        byId: byIdNext,
      };
    }),
  applyUserUpdate: (user) =>
    set((s) => {
      let changed = false;
      const touches = (m: Message) => m.sender.id === user.id || m.replyTo?.sender.id === user.id;
      const withSender = (m: Message): Message => {
        if (!touches(m)) return m;
        return {
          ...m,
          sender: m.sender.id === user.id ? user : m.sender,
          replyTo:
            m.replyTo && m.replyTo.sender.id === user.id ? { ...m.replyTo, sender: user } : m.replyTo,
        };
      };
      const byConversation: Record<string, Message[]> = {};
      for (const [id, list] of Object.entries(s.byConversation)) {
        const touched = list.some(touches);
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
      newerCursorByConversation: {},
      anchorByConversation: {},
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

export const selectAnchor =
  (conversationId: string | null | undefined) =>
  (s: MessagesState): string | null =>
    conversationId ? (s.anchorByConversation[conversationId] ?? null) : null;

export const selectHasNewer =
  (conversationId: string | null | undefined) =>
  (s: MessagesState): boolean =>
    !!conversationId && !!s.newerCursorByConversation[conversationId];

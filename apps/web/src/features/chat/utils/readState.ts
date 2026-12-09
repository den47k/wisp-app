import { api } from "@/lib/api";
import { useConversationsStore } from "@/stores/conversations";

const MARK_READ_DEBOUNCE_MS = 300;
const timers = new Map<string, ReturnType<typeof setTimeout>>();

export const isViewingConversation = (conversationId: string): boolean =>
  useConversationsStore.getState().activeId === conversationId &&
  document.visibilityState === "visible";

export const isReadingLatest = (conversationId: string): boolean =>
  isViewingConversation(conversationId) && useConversationsStore.getState().activeAtBottom;

export const markConversationRead = (conversationId: string): void => {
  useConversationsStore.getState().setHasUnread(conversationId, false);

  const pending = timers.get(conversationId);
  if (pending) clearTimeout(pending);

  timers.set(
    conversationId,
    setTimeout(() => {
      timers.delete(conversationId);
      void api.conversations.markAsRead(conversationId).catch(() => {});
    }, MARK_READ_DEBOUNCE_MS),
  );
};

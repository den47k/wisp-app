import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Message } from "@chat/domain";
import { errorMessage, isNotFound, isValidationError } from "@/lib/errors";
import { toastError } from "@/stores/toasts";
import { selectAnchor, useMessagesStore } from "@/stores/messages";
import { messagesQueryKey } from "./useMessagesQuery";

export interface MessageFlash {
  id: string;
  n: number;
  smooth: boolean;
}

const FLASH_MS = 1600;

export const useJumpToMessage = (
  conversationId: string | null,
  messages: Message[],
  anchorQuery: { isError: boolean; error: unknown },
) => {
  const queryClient = useQueryClient();
  const anchorId = useMessagesStore(selectAnchor(conversationId));
  const setAnchor = useMessagesStore((s) => s.setAnchor);
  const [pending, setPending] = useState<string | null>(null);
  const [flash, setFlash] = useState<MessageFlash | null>(null);
  const [latestKey, setLatestKey] = useState(0);
  const [settling, setSettling] = useState(false);

  const showFlash = (id: string, smooth: boolean) => {
    setFlash(null);
    requestAnimationFrame(() => setFlash({ id, smooth, n: Date.now() }));
  };

  useEffect(() => {
    setPending(null);
    setFlash(null);
    setSettling(false);
    if (!conversationId) return;
    return () => {
      const s = useMessagesStore.getState();
      if (!s.anchorByConversation[conversationId]) return;
      s.setAnchor(conversationId, null);
      if (s.newerCursorByConversation[conversationId]) {
        queryClient.removeQueries({ queryKey: ["messages", conversationId] });
        s.clearConversation(conversationId);
      }
    };
  }, [conversationId, queryClient]);

  useEffect(() => {
    if (!flash) return;
    const id = setTimeout(() => setFlash(null), FLASH_MS);
    return () => clearTimeout(id);
  }, [flash]);

  useEffect(() => {
    if (!pending || !messages.some((m) => m.id === pending)) return;
    setPending(null);
    showFlash(pending, false);
  }, [pending, messages]);

  useEffect(() => {
    if (!pending || !conversationId || !anchorQuery.isError) return;
    const gone = isNotFound(anchorQuery.error) || isValidationError(anchorQuery.error);
    toastError(
      "Couldn't open the message",
      gone ? "This message is no longer available." : errorMessage(anchorQuery.error),
    );
    setPending(null);
    setSettling(false);
    setAnchor(conversationId, null);
  }, [pending, conversationId, anchorQuery.isError, anchorQuery.error, setAnchor]);

  const jumpTo = (messageId: string) => {
    if (!conversationId) return;
    if (messages.some((m) => m.id === messageId)) {
      showFlash(messageId, true);
      return;
    }
    queryClient.removeQueries({ queryKey: messagesQueryKey(conversationId, messageId), exact: true });
    setPending(messageId);
    setSettling(true);
    setAnchor(conversationId, messageId);
  };

  const jumpToLatest = () => {
    if (!conversationId) return;
    setPending(null);
    setSettling(false);
    void queryClient.resetQueries({ queryKey: messagesQueryKey(conversationId, null), exact: true });
    setAnchor(conversationId, null);
    setLatestKey((k) => k + 1);
  };

  const onSettled = () => setSettling(false);

  return { anchorId, flash, latestKey, settling, onSettled, jumpTo, jumpToLatest };
};

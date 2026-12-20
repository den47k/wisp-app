import { useEffect } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import type { MessagesPage } from "@chat/api-client";
import { api } from "@/lib/api";
import { useMessagesStore } from "@/stores/messages";

type PageParam = { cursor: string } | { around: string } | null;

const appliedPages = new WeakSet<MessagesPage>();

export const messagesQueryKey = (conversationId: string, anchorId: string | null) =>
  ["messages", conversationId, anchorId ?? "latest"] as const;

export const useMessagesQuery = (
  conversationId: string | null | undefined,
  anchorId: string | null = null,
) => {
  const setMessages = useMessagesStore((s) => s.setMessages);
  const prependOlder = useMessagesStore((s) => s.prependOlder);
  const appendNewer = useMessagesStore((s) => s.appendNewer);
  const setStatus = useMessagesStore((s) => s.setStatus);

  const query = useInfiniteQuery({
    queryKey: messagesQueryKey(conversationId ?? "", anchorId),
    queryFn: ({ pageParam }) =>
      api.conversations.listMessages(conversationId as string, pageParam ?? undefined),
    initialPageParam: (anchorId ? { around: anchorId } : null) as PageParam,
    getNextPageParam: (lastPage): PageParam | undefined =>
      lastPage.nextCursor ? { cursor: lastPage.nextCursor } : undefined,
    getPreviousPageParam: (firstPage): PageParam | undefined =>
      firstPage.prevCursor ? { cursor: firstPage.prevCursor } : undefined,
    enabled: !!conversationId,
    staleTime: 1000 * 30,
  });

  useEffect(() => {
    if (!conversationId) return;
    if (query.isPending) {
      setStatus(conversationId, "loading");
      return;
    }
    if (query.isError) {
      setStatus(conversationId, "error");
      return;
    }
    const pages = query.data?.pages;
    const first = pages?.[0];
    const last = pages?.[pages.length - 1];
    if (!pages || !first || !last) return;

    const firstApplied = pages.findIndex((p) => appliedPages.has(p));

    if (firstApplied === -1) {
      setMessages(
        conversationId,
        pages.flatMap((p) => p.items),
        last.nextCursor,
        first.prevCursor,
      );
    } else {
      let lastApplied = firstApplied;
      while (lastApplied + 1 < pages.length && appliedPages.has(pages[lastApplied + 1] as MessagesPage)) {
        lastApplied++;
      }
      const newer = pages.slice(0, firstApplied);
      const older = pages.slice(lastApplied + 1);
      if (newer.length > 0) {
        appendNewer(conversationId, newer.flatMap((p) => p.items), first.prevCursor);
      }
      if (older.length > 0) {
        prependOlder(conversationId, older.flatMap((p) => p.items), last.nextCursor);
      }
    }
    for (const p of pages) appliedPages.add(p);
  }, [conversationId, query.isPending, query.isError, query.data, setMessages, prependOlder, appendNewer, setStatus]);

  return query;
};

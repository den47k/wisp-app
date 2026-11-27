import { useEffect } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import type { MessagesPage } from "@chat/api-client";
import { api } from "@/lib/api";
import { useMessagesStore } from "@/stores/messages";

const appliedPageCounts = new WeakMap<MessagesPage, number>();

export const useMessagesQuery = (conversationId: string | null | undefined) => {
  const setMessages = useMessagesStore((s) => s.setMessages);
  const prependOlder = useMessagesStore((s) => s.prependOlder);
  const setStatus = useMessagesStore((s) => s.setStatus);

  const query = useInfiniteQuery({
    queryKey: ["messages", conversationId],
    queryFn: ({ pageParam }) =>
      api.conversations.listMessages(conversationId as string, {
        cursor: pageParam ?? undefined,
      }),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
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
    if (!pages || !first) return;

    const nextCursor = pages[pages.length - 1]?.nextCursor ?? null;
    const applied = appliedPageCounts.get(first);

    if (applied === undefined) {
      setMessages(
        conversationId,
        pages.flatMap((p) => p.items),
        nextCursor,
      );
    } else if (pages.length > applied) {
      prependOlder(
        conversationId,
        pages.slice(applied).flatMap((p) => p.items),
        nextCursor,
      );
    }
    appliedPageCounts.set(first, pages.length);
  }, [conversationId, query.isPending, query.isError, query.data, setMessages, prependOlder, setStatus]);

  return query;
};

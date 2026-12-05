import { useEffect } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import type { ConversationsPage } from "@chat/api-client";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { useConversationsStore } from "@/stores/conversations";

const appliedPageCounts = new WeakMap<ConversationsPage, number>();

export const useConversationsQuery = () => {
  const setAll = useConversationsStore((s) => s.setAll);
  const appendPage = useConversationsStore((s) => s.appendPage);
  const setStatus = useConversationsStore((s) => s.setStatus);

  const query = useInfiniteQuery({
    queryKey: ["conversations"],
    queryFn: ({ pageParam }) => api.conversations.list({ cursor: pageParam ?? undefined }),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    staleTime: 1000 * 30,
  });

  useEffect(() => {
    if (query.isPending) {
      setStatus("loading");
      return;
    }
    if (query.isError) {
      setStatus("error", errorMessage(query.error));
      return;
    }
    const pages = query.data?.pages;
    const first = pages?.[0];
    if (!pages || !first) return;

    const nextCursor = pages[pages.length - 1]?.nextCursor ?? null;
    const applied = appliedPageCounts.get(first);

    if (applied === undefined) {
      setAll(
        pages.flatMap((p) => p.items),
        nextCursor,
      );
    } else if (pages.length > applied) {
      appendPage(
        pages.slice(applied).flatMap((p) => p.items),
        nextCursor,
      );
    }
    appliedPageCounts.set(first, pages.length);
  }, [query.isPending, query.isError, query.error, query.data, setAll, appendPage, setStatus]);

  return query;
};

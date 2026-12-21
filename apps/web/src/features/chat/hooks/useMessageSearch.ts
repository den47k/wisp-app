import { useEffect, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export const MIN_SEARCH_QUERY = 2;
const DEBOUNCE_MS = 300;

export const useMessageSearch = (conversationId: string, rawQuery: string, paused = false) => {
  const [debounced, setDebounced] = useState(rawQuery);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(rawQuery), DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [rawQuery]);

  const query = debounced.trim();
  const enabled = query.length >= MIN_SEARCH_QUERY && !paused;

  const result = useInfiniteQuery({
    queryKey: ["messages-search", conversationId, query],
    queryFn: ({ pageParam }) =>
      api.conversations.searchMessages(conversationId, {
        query,
        cursor: pageParam ?? undefined,
      }),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled,
    staleTime: 1000 * 30,
  });

  return { ...result, query, enabled, debouncing: rawQuery.trim() !== query };
};

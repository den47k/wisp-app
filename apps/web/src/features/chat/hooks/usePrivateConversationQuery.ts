import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useConversationsStore } from "@/stores/conversations";

export const usePrivateConversationQuery = (tag: string | null) => {
  const upsert = useConversationsStore((s) => s.upsert);

  const query = useQuery({
    queryKey: ["private-conversation", tag],
    queryFn: () => api.conversations.getPrivate(tag as string),
    enabled: !!tag,
    retry: false,
    gcTime: 0,
  });

  useEffect(() => {
    if (query.data) upsert(query.data);
  }, [query.data, upsert]);

  return query;
};

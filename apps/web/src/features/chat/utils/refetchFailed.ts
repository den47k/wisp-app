import { queryClient } from "@/app/query-client";

export const refetchFailedQueries = () =>
  queryClient.refetchQueries({ type: "active", predicate: (q) => q.state.status === "error" });

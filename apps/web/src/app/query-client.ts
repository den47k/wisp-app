import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { errorMessage, isRetryable } from "@/lib/errors";
import { toastError } from "@/stores/toasts";
import { useConnectionStore } from "@/stores/connection";

const markOnline = () => {
  const { online, setOnline } = useConnectionStore.getState();
  if (!online) setOnline(true);
};

declare module "@tanstack/react-query" {
  interface Register {
    mutationMeta: { inlineError?: boolean; errorTitle?: string };
  }
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onSuccess: markOnline }),
  mutationCache: new MutationCache({
    onSuccess: markOnline,
    onError: (error, _vars, _ctx, mutation) => {
      if (mutation.meta?.inlineError || mutation.options.onError) return;
      const title = mutation.meta?.errorTitle;
      if (title) toastError(title, errorMessage(error));
      else toastError(errorMessage(error));
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => failureCount < 1 && isRetryable(error),
      networkMode: "always",
    },
    mutations: {
      networkMode: "always",
    },
  },
});

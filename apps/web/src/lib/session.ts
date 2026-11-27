import { queryClient } from "@/app/query-client";
import { resetRealtimeClient } from "@/lib/realtime";
import { useAuthStore } from "@/stores/auth";
import { useConversationsStore } from "@/stores/conversations";
import { useMessagesStore } from "@/stores/messages";

export const clearSession = () => {
  resetRealtimeClient();
  queryClient.clear();
  useConversationsStore.getState().clear();
  useMessagesStore.getState().clear();
  useAuthStore.getState().clear();
};

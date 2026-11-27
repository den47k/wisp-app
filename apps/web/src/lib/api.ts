import { createApiClient, createEndpoints } from "@chat/api-client";
import { env } from "@/env";
import { getAuthToken } from "@/stores/auth";
import { clearSession } from "@/lib/session";

export const apiClient = createApiClient({
  baseURL: env.apiUrl,
  getToken: getAuthToken,
  onUnauthorized: clearSession,
});

export const api = createEndpoints(apiClient);

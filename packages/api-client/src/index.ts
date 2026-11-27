export { createApiClient, type ApiClient, type ApiClientOptions } from "./client";
export { ApiError, ApiValidationError, ApiResponseShapeError } from "./errors";
export { authEndpoints } from "./endpoints/auth";
export {
  conversationEndpoints,
  type ConversationsPage,
  type MessagesPage,
} from "./endpoints/conversations";
export { realtimeEndpoints } from "./endpoints/realtime";
export { userEndpoints } from "./endpoints/users";

import type { ApiClient } from "./client";
import { authEndpoints } from "./endpoints/auth";
import { conversationEndpoints } from "./endpoints/conversations";
import { realtimeEndpoints } from "./endpoints/realtime";
import { userEndpoints } from "./endpoints/users";

export const createEndpoints = (client: ApiClient) => ({
  auth: authEndpoints(client),
  conversations: conversationEndpoints(client),
  realtime: realtimeEndpoints(client),
  users: userEndpoints(client),
});

export type Endpoints = ReturnType<typeof createEndpoints>;

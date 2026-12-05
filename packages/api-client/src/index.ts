export { createApiClient, type ApiClient, type ApiClientOptions } from "./client";
export { ApiError, ApiValidationError, ApiResponseShapeError, NetworkError } from "./errors";
export { authEndpoints } from "./endpoints/auth";
export {
  conversationEndpoints,
  type ConversationsPage,
  type MessagesPage,
} from "./endpoints/conversations";
export { realtimeEndpoints } from "./endpoints/realtime";
export { userEndpoints } from "./endpoints/users";
export { deviceEndpoints } from "./endpoints/devices";

import type { ApiClient } from "./client";
import { authEndpoints } from "./endpoints/auth";
import { conversationEndpoints } from "./endpoints/conversations";
import { realtimeEndpoints } from "./endpoints/realtime";
import { userEndpoints } from "./endpoints/users";
import { deviceEndpoints } from "./endpoints/devices";

export const createEndpoints = (client: ApiClient) => ({
  auth: authEndpoints(client),
  conversations: conversationEndpoints(client),
  realtime: realtimeEndpoints(client),
  users: userEndpoints(client),
  devices: deviceEndpoints(client),
});

export type Endpoints = ReturnType<typeof createEndpoints>;

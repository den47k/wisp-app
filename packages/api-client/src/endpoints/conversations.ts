import {
  ConversationSchema,
  CreatePrivateConversationResponseSchema,
  DeleteMessageResponseSchema,
  PaginatedConversationsSchema,
  PaginatedMessagesSchema,
  SingleConversationSchema,
  StoreMessageResponseSchema,
  UpdateMessageResponseSchema,
  type Conversation,
  type DeleteMessageResponse,
  type Message,
  type SendMessageRequest,
  type StoreMessageResponse,
} from "@chat/domain";
import { request, requestMultipart, type ApiClient } from "../client";

export interface ConversationsPage {
  items: Conversation[];
  nextCursor: string | null;
}

export interface MessagesPage {
  items: Message[];
  nextCursor: string | null;
  prevCursor: string | null;
}

const extractCursor = (links?: { next?: string | null } | undefined): string | null => {
  if (!links?.next) return null;
  const qIdx = links.next.indexOf("?");
  if (qIdx === -1) return null;
  const search = links.next.slice(qIdx + 1);
  for (const part of search.split("&")) {
    const [k, v] = part.split("=");
    if (k === "cursor" && v != null) return decodeURIComponent(v);
  }
  return null;
};

export const conversationEndpoints = (client: ApiClient) => ({
  list: async (params?: { cursor?: string }): Promise<ConversationsPage> => {
    const res = await request(client, "/conversations", PaginatedConversationsSchema, {
      method: "GET",
      params,
    });
    const nextCursor = res.meta?.next_cursor ?? extractCursor(res.links) ?? null;
    return { items: res.data, nextCursor };
  },

  getPrivate: async (tag: string): Promise<Conversation> => {
    const res = await request(
      client,
      `/conversations/private/${encodeURIComponent(tag)}`,
      SingleConversationSchema,
      { method: "GET" },
    );
    return res.data;
  },

  createPrivate: async (
    user_id: string,
    should_join_now: boolean = false,
  ): Promise<Conversation> => {
    const res = await request(
      client,
      "/conversations/private",
      CreatePrivateConversationResponseSchema,
      { method: "POST", data: { user_id, should_join_now } },
    );
    return res.data;
  },

  delete: async (id: string): Promise<void> => {
    await client.delete(`/conversations/${id}`);
  },

  markAsRead: async (id: string): Promise<void> => {
    await client.post(`/conversations/${id}/read`);
  },

  listMessages: async (
    id: string,
    params?: { cursor?: string; around?: string; limit?: number },
  ): Promise<MessagesPage> => {
    const res = await request(
      client,
      `/conversations/${id}/messages`,
      PaginatedMessagesSchema,
      { method: "GET", params },
    );
    const nextCursor = res.meta?.next_cursor ?? extractCursor(res.links) ?? null;
    return { items: res.data, nextCursor, prevCursor: res.meta?.prev_cursor ?? null };
  },

  searchMessages: async (
    id: string,
    params: { query: string; cursor?: string },
  ): Promise<MessagesPage> => {
    const res = await request(
      client,
      `/conversations/${id}/messages/search`,
      PaginatedMessagesSchema,
      { method: "GET", params },
    );
    const nextCursor = res.meta?.next_cursor ?? extractCursor(res.links) ?? null;
    return { items: res.data, nextCursor, prevCursor: null };
  },

  sendMessage: async (
    id: string,
    body: SendMessageRequest,
  ): Promise<StoreMessageResponse["data"]> => {
    const res = await request(
      client,
      `/conversations/${id}/messages`,
      StoreMessageResponseSchema,
      { method: "POST", data: body },
    );
    return res.data;
  },

  sendAttachment: async (
    id: string,
    file: File,
    caption: string,
    onProgress?: (fraction: number) => void,
    parentId?: string,
  ): Promise<StoreMessageResponse["data"]> => {
    const form = new FormData();
    form.append("attachment", file);
    if (caption) form.append("content", caption);
    if (parentId) form.append("parent_id", parentId);
    const res = await requestMultipart(
      client,
      `/conversations/${id}/messages`,
      StoreMessageResponseSchema,
      form,
      {
        onUploadProgress: (e) => {
          if (e.total) onProgress?.(e.loaded / e.total);
        },
      },
    );
    return res.data;
  },

  updateMessage: async (
    conversationId: string,
    messageId: string,
    body: { content: string },
  ): Promise<Message> => {
    const res = await request(
      client,
      `/conversations/${conversationId}/messages/${messageId}`,
      UpdateMessageResponseSchema,
      { method: "PATCH", data: body },
    );
    return res.data;
  },

  deleteMessage: async (
    conversationId: string,
    messageId: string,
  ): Promise<DeleteMessageResponse["data"]> => {
    const res = await request(
      client,
      `/conversations/${conversationId}/messages/${messageId}`,
      DeleteMessageResponseSchema,
      { method: "DELETE" },
    );
    return res.data;
  },
});

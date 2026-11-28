import {
  MessageResponseSchema,
  SearchUsersResponseSchema,
  UpdateAvatarResponseSchema,
  UpdateProfileResponseSchema,
  type UpdateAvatarResponse,
  type UpdateProfileRequest,
  type UpdateProfileResponse,
  type User,
} from "@chat/domain";
import { request, requestMultipart, type ApiClient } from "../client";

export const userEndpoints = (client: ApiClient) => ({
  search: async (query: string): Promise<User[]> => {
    const res = await request(client, "/users/search", SearchUsersResponseSchema, {
      method: "GET",
      params: { query },
    });
    return res.data;
  },

  update: (userId: string, body: UpdateProfileRequest): Promise<UpdateProfileResponse> =>
    request(client, `/users/${userId}`, UpdateProfileResponseSchema, {
      method: "PATCH",
      data: body,
    }),

  uploadAvatar: (userId: string, file: File, token?: string): Promise<UpdateAvatarResponse> => {
    const form = new FormData();
    form.append("avatar", file);
    return requestMultipart(
      client,
      `/users/${userId}/avatar`,
      UpdateAvatarResponseSchema,
      form,
      token ? { headers: { Authorization: `Bearer ${token}` } } : {},
    );
  },

  deleteAvatar: async (userId: string): Promise<void> => {
    await request(client, `/users/${userId}/avatar`, MessageResponseSchema, { method: "DELETE" });
  },
});

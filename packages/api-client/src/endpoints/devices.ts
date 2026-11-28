import {
  DeviceListResponseSchema,
  DeviceResponseSchema,
  type Device,
  type RenameDeviceRequest,
} from "@chat/domain";
import { request, type ApiClient } from "../client";

export const deviceEndpoints = (client: ApiClient) => ({
  list: async (): Promise<Device[]> => {
    const res = await request(client, "/auth/devices", DeviceListResponseSchema, { method: "GET" });
    return res.data;
  },

  rename: async (id: string, body: RenameDeviceRequest): Promise<Device> => {
    const res = await request(client, `/auth/devices/${id}`, DeviceResponseSchema, {
      method: "PATCH",
      data: body,
    });
    return res.data;
  },

  revoke: async (id: string): Promise<void> => {
    await client.delete(`/auth/devices/${id}`);
  },
});

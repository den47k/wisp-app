import { api } from "@/lib/api";

export type Provider = "google" | "github";

export const oauthBegin = async (provider: Provider): Promise<void> => {
  const { url } = await api.auth.oauthRedirect(provider);
  window.location.assign(url);
};

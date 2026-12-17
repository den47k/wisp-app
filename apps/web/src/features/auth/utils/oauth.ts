import type { OAuthProvider } from "@chat/domain";
import { api } from "@/lib/api";

export type Provider = OAuthProvider;

export type LinkResult = { provider: Provider; error?: string };

export const oauthConnect = async (provider: Provider): Promise<void> => {
  const { url } = await api.auth.oauthLinkRedirect(provider);
  window.location.assign(url);
};

export const oauthBegin = async (provider: Provider): Promise<void> => {
  const { url } = await api.auth.oauthRedirect(provider);
  window.location.assign(url);
};

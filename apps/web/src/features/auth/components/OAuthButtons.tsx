import { useState } from "react";
import { errorMessage } from "@/lib/errors";
import { oauthBegin, type Provider } from "../utils/oauth";
import { GitHubMark, GoogleMark } from "./ProviderMarks";

interface OAuthButtonsProps {
  onError: (message: string) => void;
}

export const OAuthButtons = ({ onError }: OAuthButtonsProps) => {
  const [busy, setBusy] = useState<Provider | null>(null);

  const handle = async (provider: Provider) => {
    setBusy(provider);
    try {
      await oauthBegin(provider);
    } catch (e) {
      setBusy(null);
      onError(errorMessage(e, "OAuth failed"));
    }
  };

  return (
    <div className="wh-oauth-row">
      <button
        type="button"
        className="wh-oa-btn"
        onClick={() => handle("google")}
        disabled={busy !== null}
      >
        <GoogleMark />
        {busy === "google" ? "Redirecting…" : "Google"}
      </button>
      <button
        type="button"
        className="wh-oa-btn"
        onClick={() => handle("github")}
        disabled={busy !== null}
      >
        <GitHubMark />
        {busy === "github" ? "Redirecting…" : "GitHub"}
      </button>
    </div>
  );
};

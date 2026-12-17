import { useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { OAuthIdentity, OAuthProvider } from "@chat/domain";
import { Alert, ConfirmDialog, LinkButton, Skeleton } from "@chat/ui";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { GitHubMark, GoogleMark } from "@/features/auth/components/ProviderMarks";
import { oauthConnect, type LinkResult } from "@/features/auth/utils/oauth";
import { formatDate } from "../../utils/time";
import { LoadError } from "../LoadError";
import { PasswordRow } from "./PasswordRow";

const IDENTITIES_KEY = ["oauth-identities"];

const PROVIDERS: { id: OAuthProvider; label: string; mark: ReactNode }[] = [
  { id: "google", label: "Google", mark: <GoogleMark /> },
  { id: "github", label: "GitHub", mark: <GitHubMark /> },
];

const describe = (identity: OAuthIdentity): string =>
  [identity.email, `Connected ${formatDate(identity.linkedAt)}`].filter(Boolean).join(" · ");

export const ConnectedAccounts = ({ linkResult }: { linkResult: LinkResult | null }) => {
  const queryClient = useQueryClient();
  const [pendingUnlink, setPendingUnlink] = useState<OAuthIdentity | null>(null);
  const [connecting, setConnecting] = useState<OAuthProvider | null>(null);
  const [connectError, setConnectError] = useState<string | null>(null);

  const connect = async (provider: OAuthProvider) => {
    setConnecting(provider);
    setConnectError(null);
    try {
      await oauthConnect(provider);
    } catch (e) {
      setConnecting(null);
      setConnectError(errorMessage(e, "Couldn't start connecting."));
    }
  };

  const labelOf = (provider: OAuthProvider) => PROVIDERS.find((p) => p.id === provider)?.label ?? "";
  const notice = connectError
    ? { tone: "danger" as const, text: connectError }
    : linkResult?.error
      ? { tone: "danger" as const, text: linkResult.error }
      : linkResult
        ? { tone: "success" as const, text: `${labelOf(linkResult.provider)} connected.` }
        : null;

  const identitiesQuery = useQuery({
    queryKey: IDENTITIES_KEY,
    queryFn: () => api.auth.oauthIdentities(),
    staleTime: 0,
  });

  const unlink = useMutation({
    mutationFn: (identity: OAuthIdentity) => api.auth.oauthUnlink(identity.id),
    meta: { inlineError: true },
    onSuccess: () => {
      setPendingUnlink(null);
      void queryClient.invalidateQueries({ queryKey: IDENTITIES_KEY });
    },
  });

  const pendingLabel = pendingUnlink ? labelOf(pendingUnlink.provider) : "";

  return (
    <div className="wh-settings-section">
      <h4 className="wh-settings-label">Accounts</h4>
      {notice && (
        <Alert tone={notice.tone} className="wh-settings-notice">
          {notice.text}
        </Alert>
      )}
      <PasswordRow />

      {identitiesQuery.isPending ? (
        <div aria-busy="true">
          {PROVIDERS.map((p, i) => (
            <div key={p.id} className="wh-settings-row wh-session-row">
              <Skeleton width={32} height={32} radius={9} delay={i * 120} />
              <div className="wh-session-main">
                <Skeleton width={i ? 70 : 90} height={12} delay={i * 120} />
                <Skeleton width={i ? 140 : 210} height={9} delay={i * 120 + 60} />
              </div>
              <Skeleton width={52} height={28} radius={8} delay={i * 120 + 90} />
            </div>
          ))}
        </div>
      ) : identitiesQuery.isError ? (
        <LoadError
          title="Couldn't load connected accounts"
          error={identitiesQuery.error}
          onRetry={() => void identitiesQuery.refetch()}
        />
      ) : (
        PROVIDERS.map((p) => {
          const identity = identitiesQuery.data.find((i) => i.provider === p.id);
          return (
            <div key={p.id} className="wh-settings-row wh-session-row">
              <span className="wh-session-icon">{p.mark}</span>
              <div className="wh-session-main">
                <div className="wh-settings-lbl">{p.label}</div>
                <div className="wh-settings-desc">
                  {identity ? describe(identity) : "Not connected"}
                </div>
                {identity && !identity.canUnlink && (
                  <div className="wh-settings-desc">
                    This is your only way to sign in. Set a password above to unlink it.
                  </div>
                )}
              </div>
              {!identity && (
                <div className="wh-session-actions">
                  <LinkButton onClick={() => void connect(p.id)} disabled={connecting !== null}>
                    {connecting === p.id ? "Redirecting…" : "Connect"}
                  </LinkButton>
                </div>
              )}
              {identity && (
                <div className="wh-session-actions">
                  <LinkButton
                    tone="danger"
                    disabled={!identity.canUnlink}
                    onClick={() => {
                      unlink.reset();
                      setPendingUnlink(identity);
                    }}
                  >
                    Unlink
                  </LinkButton>
                </div>
              )}
            </div>
          );
        })
      )}

      <ConfirmDialog
        open={pendingUnlink != null}
        onClose={() => setPendingUnlink(null)}
        onConfirm={() => pendingUnlink && unlink.mutate(pendingUnlink)}
        error={unlink.isError ? errorMessage(unlink.error) : null}
        title={`Unlink ${pendingLabel}?`}
        description={`You won't be able to sign in with ${pendingLabel} anymore.`}
        confirmLabel="Unlink"
        pending={unlink.isPending}
        pendingLabel="Unlinking…"
      />
    </div>
  );
};

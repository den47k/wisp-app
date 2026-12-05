import { useState, type KeyboardEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RenameDeviceRequestSchema, type Device } from "@chat/domain";
import { Alert, ConfirmDialog, Icon, IconButton, LinkButton, Skeleton } from "@chat/ui";
import { api } from "@/lib/api";
import { clearSession } from "@/lib/session";
import { errorMessage, isValidationError, requestErrorMessage } from "@/lib/errors";
import { formatRelative } from "../../utils/time";
import { LoadError } from "../LoadError";

const DEVICES_KEY = ["devices"];

const describe = (d: Device): string => {
  const parts = [d.browser, d.platform].filter(Boolean);
  const where = d.lastSeenIp ?? d.ipAddress;
  if (where) parts.push(where);
  if (d.isCurrent) parts.push("Active now");
  else if (d.lastSeenAt) {
    const ago = formatRelative(d.lastSeenAt);
    parts.push(ago === "now" ? "Active now" : `Last active ${ago}`);
  }
  return parts.join(" · ");
};

export const SessionsTab = () => {
  const queryClient = useQueryClient();
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [renameError, setRenameError] = useState<string | null>(null);
  const [pendingRevoke, setPendingRevoke] = useState<Device | null>(null);
  const [confirmLogoutAll, setConfirmLogoutAll] = useState(false);

  const devicesQuery = useQuery({
    queryKey: DEVICES_KEY,
    queryFn: () => api.devices.list(),
    staleTime: 0,
  });

  const rename = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      api.devices.rename(id, { device_name: name }),
    onSuccess: (device) => {
      queryClient.setQueryData<Device[]>(DEVICES_KEY, (list) =>
        list?.map((d) => (d.id === device.id ? device : d)),
      );
      setRenamingId(null);
    },
    onError: (e) => {
      if (isValidationError(e)) setRenameError(errorMessage(e));
    },
  });

  const revoke = useMutation({
    mutationFn: (device: Device) => api.devices.revoke(device.id),
    meta: { inlineError: true },
    onSuccess: (_res, device) => {
      setPendingRevoke(null);
      if (device.isCurrent) {
        clearSession();
        return;
      }
      queryClient.setQueryData<Device[]>(DEVICES_KEY, (list) =>
        list?.filter((d) => d.id !== device.id),
      );
    },
  });

  const logoutAll = useMutation({
    mutationFn: () => api.auth.logoutAll(),
    meta: { inlineError: true },
    onSettled: clearSession,
  });

  const startRename = (d: Device) => {
    rename.reset();
    setRenamingId(d.id);
    setDraft(d.deviceName);
    setRenameError(null);
  };

  const submitRename = () => {
    if (!renamingId) return;
    const parsed = RenameDeviceRequestSchema.safeParse({ device_name: draft });
    if (!parsed.success) {
      setRenameError(parsed.error.issues[0]?.message ?? "Invalid name");
      return;
    }
    rename.mutate({ id: renamingId, name: parsed.data.device_name });
  };

  const onRenameKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      submitRename();
    } else if (e.key === "Escape") {
      e.preventDefault();
      setRenamingId(null);
    }
  };

  const devices = [...(devicesQuery.data ?? [])].sort(
    (a, b) => Number(b.isCurrent) - Number(a.isCurrent),
  );

  return (
    <div>
      <div className="wh-settings-h-row">
        <h3 className="wh-settings-h">Sessions</h3>
      </div>
      <p className="wh-tfa-lede">
        Devices that are signed in to your account. Sign out of any you don't recognize.
      </p>

      {devicesQuery.isPending ? (
        <div aria-busy="true">
          {[0, 1].map((i) => (
            <div key={i} className="wh-settings-row">
              <div className="wh-session-main">
                <Skeleton width={i ? 120 : 160} height={12} delay={i * 120} />
                <Skeleton width={i ? 180 : 230} height={9} delay={i * 120 + 60} />
              </div>
              <div className="wh-session-actions">
                <Skeleton width={28} height={28} radius={8} delay={i * 120 + 90} />
                <Skeleton width={64} height={28} radius={8} delay={i * 120 + 120} />
              </div>
            </div>
          ))}
        </div>
      ) : devicesQuery.isError ? (
        <LoadError
          title="Couldn't load devices"
          error={devicesQuery.error}
          onRetry={() => void devicesQuery.refetch()}
        />
      ) : (
        devices.map((d) => (
          <div key={d.id} className="wh-settings-row wh-session-row">
            <div className="wh-session-main">
              {renamingId === d.id ? (
                <>
                  <div className={"wh-input-wrap wh-input-wrap--sm" + (renameError ? " is-err" : "")}>
                    <input
                      value={draft}
                      onChange={(e) => {
                        setDraft(e.target.value);
                        if (renameError) setRenameError(null);
                      }}
                      onKeyDown={onRenameKey}
                      disabled={rename.isPending}
                      autoFocus
                    />
                  </div>
                  {renameError && <div className="wh-err">{renameError}</div>}
                </>
              ) : (
                <div className="wh-settings-lbl wh-session-name">
                  <span>{d.deviceName}</span>
                  {d.isCurrent && <span className="wh-badge-ok">This device</span>}
                </div>
              )}
              <div className="wh-settings-desc">{describe(d)}</div>
            </div>
            <div className="wh-session-actions">
              {renamingId === d.id ? (
                <>
                  <IconButton icon="check" label="Save name" onClick={submitRename} />
                  <IconButton icon="x" label="Cancel" onClick={() => setRenamingId(null)} />
                </>
              ) : (
                <>
                  <IconButton icon="edit" label="Rename" onClick={() => startRename(d)} />
                  <LinkButton
                    tone="danger"
                    onClick={() => {
                      revoke.reset();
                      setPendingRevoke(d);
                    }}
                  >
                    Sign out
                  </LinkButton>
                </>
              )}
            </div>
            {renamingId === d.id && requestErrorMessage(rename.error) && (
              <Alert className="wh-session-alert">{requestErrorMessage(rename.error)}</Alert>
            )}
          </div>
        ))
      )}

      <div className="wh-settings-row">
        <div>
          <div className="wh-settings-lbl wh-settings-lbl--danger">Sign out of all devices</div>
          <div className="wh-settings-desc">Including this one. You'll need to sign in again.</div>
        </div>
        <LinkButton
          tone="danger"
          leading={<Icon name="logout" size={13} />}
          onClick={() => setConfirmLogoutAll(true)}
        >
          Sign out all
        </LinkButton>
      </div>

      <ConfirmDialog
        open={pendingRevoke != null}
        onClose={() => setPendingRevoke(null)}
        onConfirm={() => pendingRevoke && revoke.mutate(pendingRevoke)}
        error={revoke.isError ? errorMessage(revoke.error) : null}
        title={pendingRevoke?.isCurrent ? "Sign out of this device?" : "Sign out this device?"}
        description={
          pendingRevoke?.isCurrent
            ? "You'll need to sign in again here."
            : `"${pendingRevoke?.deviceName ?? ""}" will be signed out and will need to sign in again.`
        }
        confirmLabel="Sign out"
        pending={revoke.isPending}
        pendingLabel="Signing out…"
      />

      <ConfirmDialog
        open={confirmLogoutAll}
        onClose={() => setConfirmLogoutAll(false)}
        onConfirm={() => logoutAll.mutate()}
        title="Sign out of all devices?"
        description="Every device, including this one, will be signed out."
        confirmLabel="Sign out all"
        pending={logoutAll.isPending}
        pendingLabel="Signing out…"
      />
    </div>
  );
};

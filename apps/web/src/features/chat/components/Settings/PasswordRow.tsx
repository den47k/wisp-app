import { useState } from "react";
import { useForm, type FieldValues, type Path, type UseFormSetError } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ChangePasswordRequestSchema,
  NewPasswordFormSchema,
  type ChangePasswordRequest,
  type NewPasswordForm,
} from "@chat/domain";
import { Alert, Button, Icon, LinkButton, OtpInput, PasswordField } from "@chat/ui";
import { api } from "@/lib/api";
import { useAuthStore } from "@/stores/auth";
import { errorMessage, isValidationError, requestErrorMessage } from "@/lib/errors";
import { useRateLimit } from "@/hooks/useRateLimit";

type Mode = "idle" | "change" | "set";

const applyFieldErrors = <T extends FieldValues>(
  e: unknown,
  fields: string[],
  setError: UseFormSetError<T>,
): Record<string, string> => {
  const rest: Record<string, string> = {};
  if (!isValidationError(e)) return rest;
  for (const [field, messages] of Object.entries(e.errors)) {
    const message = messages[0] ?? errorMessage(e);
    if (fields.includes(field)) setError(field as Path<T>, { message });
    else rest[field] = message;
  }
  return rest;
};

export const PasswordRow = () => {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<Mode>("idle");
  const [done, setDone] = useState(false);
  const hasPassword = !!user?.hasPassword;

  const sendCode = useMutation({
    mutationFn: () => api.auth.sendSetPasswordCode(),
    meta: { inlineError: true },
  });

  const onSaved = () => {
    if (user) setUser({ ...user, hasPassword: true });
    void queryClient.invalidateQueries({ queryKey: ["oauth-identities"] });
    void queryClient.invalidateQueries({ queryKey: ["devices"] });
    setMode("idle");
    setDone(true);
  };

  const open = (next: Mode) => {
    setDone(false);
    setMode(next);
    if (next === "set") {
      sendCode.reset();
      sendCode.mutate();
    }
  };

  return (
    <div className="wh-settings-row wh-session-row">
      <span className="wh-session-icon">
        <Icon name="lock" size={16} />
      </span>
      <div className="wh-session-main">
        <div className="wh-settings-lbl">Password</div>
        <div className="wh-settings-desc">
          {hasPassword ? `Sign in with ${user?.email ?? "your email"}` : "Not set"}
        </div>
      </div>
      {mode === "idle" && (
        <div className="wh-session-actions">
          <LinkButton onClick={() => open(hasPassword ? "change" : "set")}>
            {hasPassword ? "Change" : "Set password"}
          </LinkButton>
        </div>
      )}
      {done && (
        <Alert tone="success" className="wh-session-alert">
          Password saved. Other devices were signed out.
        </Alert>
      )}
      {mode === "change" && <ChangeForm onCancel={() => setMode("idle")} onSaved={onSaved} />}
      {mode === "set" && (
        <SetForm
          email={user?.email ?? ""}
          sendCode={sendCode}
          onCancel={() => setMode("idle")}
          onSaved={onSaved}
        />
      )}
    </div>
  );
};

const ChangeForm = ({ onCancel, onSaved }: { onCancel: () => void; onSaved: () => void }) => {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ChangePasswordRequest>({
    resolver: zodResolver(ChangePasswordRequestSchema),
    defaultValues: { current_password: "", password: "", password_confirmation: "" },
  });
  const [rootError, setRootError] = useState<string | null>(null);
  const limit = useRateLimit(() => mutation.reset());

  const mutation = useMutation({
    mutationFn: (body: ChangePasswordRequest) => api.auth.changePassword(body),
    onSuccess: onSaved,
    onError: (e) => {
      if (limit.capture(e)) return;
      const rest = applyFieldErrors(
        e,
        ["current_password", "password", "password_confirmation"],
        setError,
      );
      setRootError(Object.values(rest)[0] ?? null);
    },
  });
  const requestError = limit.active
    ? limit.message
    : (rootError ?? requestErrorMessage(mutation.error));

  return (
    <form
      className="wh-tfa-confirm wh-password-form"
      onSubmit={handleSubmit((d) => {
        setRootError(null);
        mutation.mutate(d);
      })}
      noValidate
    >
      <div className="wh-tfa-confirm-ttl">Change password</div>
      <div className="wh-tfa-confirm-desc">
        Other devices will be signed out. You stay signed in here.
      </div>
      <PasswordField
        registration={register("current_password")}
        error={errors.current_password}
        placeholder="Current password"
        autoComplete="current-password"
        autoFocus
      />
      <PasswordField
        registration={register("password")}
        error={errors.password}
        placeholder="New password"
        autoComplete="new-password"
      />
      <PasswordField
        registration={register("password_confirmation")}
        error={errors.password_confirmation}
        placeholder="Repeat new password"
        autoComplete="new-password"
      />
      {requestError && <Alert className="wh-tfa-alert">{requestError}</Alert>}
      <div className="wh-tfa-actions">
        <Button variant="ghost" size="auto" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          size="auto"
          disabled={mutation.isPending || limit.active}
        >
          {mutation.isPending ? "Saving…" : "Change password"}
        </Button>
      </div>
    </form>
  );
};

const SetForm = ({
  email,
  sendCode,
  onCancel,
  onSaved,
}: {
  email: string;
  sendCode: { mutate: () => void; isPending: boolean; isError: boolean; error: unknown };
  onCancel: () => void;
  onSaved: () => void;
}) => {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<NewPasswordForm>({
    resolver: zodResolver(NewPasswordFormSchema),
    defaultValues: { password: "", password_confirmation: "" },
  });
  const [otp, setOtp] = useState("");
  const [otpError, setOtpError] = useState<string | null>(null);
  const [rootError, setRootError] = useState<string | null>(null);
  const limit = useRateLimit(() => mutation.reset());

  const mutation = useMutation({
    mutationFn: (body: NewPasswordForm) => api.auth.setPassword({ ...body, otp }),
    onSuccess: onSaved,
    onError: (e) => {
      if (limit.capture(e)) return;
      const rest = applyFieldErrors(e, ["password", "password_confirmation"], setError);
      if (rest.otp) setOtpError(rest.otp);
      delete rest.otp;
      setRootError(Object.values(rest)[0] ?? null);
    },
  });

  const submit = handleSubmit((d) => {
    setRootError(null);
    if (!/^\d{6}$/.test(otp)) {
      setOtpError("Enter the 6-digit code from the email.");
      return;
    }
    mutation.mutate(d);
  });

  const sendError = sendCode.isError ? errorMessage(sendCode.error) : null;
  const requestError = limit.active
    ? limit.message
    : (rootError ?? sendError ?? requestErrorMessage(mutation.error));

  return (
    <form className="wh-tfa-confirm wh-password-form" onSubmit={submit} noValidate>
      <div className="wh-tfa-confirm-ttl">Set a password</div>
      <div className="wh-tfa-confirm-desc">
        {sendCode.isPending
          ? "Sending a code…"
          : `We sent a 6-digit code to ${email}. Other devices will be signed out.`}
      </div>
      <div className="wh-tfa-verify-row">
        <div className="wh-tfa-verify-lbl">Code from the email</div>
        <OtpInput
          value={otp}
          onChange={(v) => {
            setOtp(v);
            if (otpError) setOtpError(null);
          }}
          hasError={!!otpError}
          autoFocus
        />
        {otpError && <div className="wh-err">{otpError}</div>}
      </div>
      <PasswordField
        registration={register("password")}
        error={errors.password}
        placeholder="New password"
        autoComplete="new-password"
      />
      <PasswordField
        registration={register("password_confirmation")}
        error={errors.password_confirmation}
        placeholder="Repeat new password"
        autoComplete="new-password"
      />
      {requestError && <Alert className="wh-tfa-alert">{requestError}</Alert>}
      <div className="wh-tfa-actions wh-password-actions">
        <LinkButton onClick={() => sendCode.mutate()} disabled={sendCode.isPending}>
          Resend code
        </LinkButton>
        <Button variant="ghost" size="auto" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          size="auto"
          disabled={mutation.isPending || limit.active}
        >
          {mutation.isPending ? "Saving…" : "Set password"}
        </Button>
      </div>
    </form>
  );
};

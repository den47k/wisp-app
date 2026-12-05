import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Link } from "react-router";
import {
  LoginRequestSchema,
  type LoginRequest,
  type LoginSuccess,
} from "@chat/domain";
import { ApiError } from "@chat/api-client";
import { Alert, Button, Icon, PasswordField } from "@chat/ui";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { useRateLimit } from "@/hooks/useRateLimit";
import { deviceName } from "../../utils/deviceName";
import { OAuthButtons } from "../OAuthButtons";

interface CredentialsStepProps {
  flash: string | null;
  oauthError: string | null;
  onLoggedIn: (res: LoginSuccess) => void;
  onChallenge: (challengeToken: string) => void;
  onInactive: (status: "pending_email" | "pending_profile") => void;
}

export const CredentialsStep = ({
  flash,
  oauthError,
  onLoggedIn,
  onChallenge,
  onInactive,
}: CredentialsStepProps) => {
  const {
    register,
    handleSubmit,
    formState: { errors },
    setError,
    clearErrors,
  } = useForm<LoginRequest>({
    resolver: zodResolver(LoginRequestSchema),
    defaultValues: { device_name: deviceName() },
  });

  const limit = useRateLimit();
  const [providerError, setProviderError] = useState<string | null>(
    oauthError ? "Sign-in with provider was cancelled or failed." : null,
  );

  const mutation = useMutation({
    mutationFn: (data: LoginRequest) => api.auth.login(data),
    onSuccess: (res) => {
      if (res.status === "authenticated") {
        onLoggedIn(res);
      } else {
        onChallenge(res.challenge_token);
      }
    },
    onError: (e: unknown) => {
      if (limit.capture(e)) {
        clearErrors("root");
        return;
      }
      if (e instanceof ApiError && e.status === 403) {
        const data = e.data as { status?: string } | null;
        if (data?.status === "pending_email" || data?.status === "pending_profile") {
          onInactive(data.status);
          return;
        }
      }
      const msg = errorMessage(e, "Sign-in failed");
      setError("root", { message: msg });
    },
  });

  return (
    <>
      <h2 className="wh-onb-h wh-onb-h--sm">Welcome back</h2>
      <p className="wh-onb-tag wh-onb-tag--sm">Sign in to Wisp.</p>

      {flash && (
        <Alert tone="success" className="wh-onb-alert-flash">
          {flash}
        </Alert>
      )}

      <form
        onSubmit={handleSubmit((d) => mutation.mutate(d))}
        style={{ width: "100%", display: "flex", flexDirection: "column" }}
        noValidate
      >
        <div className="wh-field">
          <div className={"wh-input-wrap" + (errors.email ? " is-err" : "")}>
            <input
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              autoFocus
              {...register("email")}
            />
          </div>
          {errors.email && <div className="wh-err">{errors.email.message}</div>}
        </div>

        <PasswordField
          registration={register("password")}
          error={errors.password}
          placeholder="Password"
          autoComplete="current-password"
        />

        <input type="hidden" {...register("device_name")} />

        <div className="wh-form-row">
          <Link to="/forgot-password" className="wh-link-soft">
            Forgot password?
          </Link>
        </div>

        {limit.message ? (
          <Alert>{limit.message}</Alert>
        ) : (
          errors.root && <Alert>{errors.root.message}</Alert>
        )}

        <Button type="submit" disabled={mutation.isPending || limit.active} className="wh-onb-cta">
          {mutation.isPending ? (
            "Signing in…"
          ) : (
            <>
              Sign in <Icon name="arrow" size={15} />
            </>
          )}
        </Button>
      </form>

      <div className="wh-divider">or</div>

      <OAuthButtons onError={setProviderError} />
      {providerError && <Alert className="wh-onb-alert-oauth">{providerError}</Alert>}

      <p style={{ marginTop: 18, fontSize: 13, color: "var(--wh-text-dim)" }}>
        No account?{" "}
        <Link to="/register" className="wh-link-soft" style={{ textDecoration: "underline" }}>
          Create one
        </Link>
      </p>
    </>
  );
};

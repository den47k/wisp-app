import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Link } from "react-router";
import {
  OAuthConfirmLinkRequestSchema,
  type OAuthConfirmLinkRequest,
  type OAuthConfirmLinkResult,
} from "@chat/domain";
import { Alert, Button, Icon, PasswordField } from "@chat/ui";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { useRateLimit } from "@/hooks/useRateLimit";
import { deviceName } from "../utils/deviceName";
import type { Provider } from "../utils/oauth";

interface OAuthCallbackLinkFormProps {
  provider: Provider;
  linkToken: string;
  onResult: (res: OAuthConfirmLinkResult) => void;
}

export const OAuthCallbackLinkForm = ({
  provider,
  linkToken,
  onResult,
}: OAuthCallbackLinkFormProps) => {
  const {
    register,
    handleSubmit,
    formState: { errors },
    setError,
    clearErrors,
  } = useForm<OAuthConfirmLinkRequest>({
    resolver: zodResolver(OAuthConfirmLinkRequestSchema),
    defaultValues: { password: "", device_name: deviceName() },
  });

  const limit = useRateLimit();

  const mutation = useMutation({
    mutationFn: (data: OAuthConfirmLinkRequest) =>
      api.auth.oauthConfirmLink(provider, data, linkToken),
    onSuccess: (res) => onResult(res),
    onError: (e: Error) => {
      if (limit.capture(e)) {
        clearErrors("root");
        return;
      }
      setError("root", { message: errorMessage(e) });
    },
  });

  const label = provider === "google" ? "Google" : "GitHub";

  return (
    <>
      <h2 className="wh-onb-h wh-onb-h--sm">Link your {label} account</h2>
      <p className="wh-onb-tag wh-onb-tag--sm">
        An account with this email already exists. Enter your password to link {label}.
      </p>

      <form
        onSubmit={handleSubmit((d) => mutation.mutate(d))}
        style={{ width: "100%", display: "flex", flexDirection: "column" }}
        noValidate
      >
        <PasswordField
          registration={register("password")}
          error={errors.password}
          placeholder="Password"
          autoComplete="current-password"
          autoFocus
        />

        <input type="hidden" {...register("device_name")} />

        {limit.message ? (
          <Alert>{limit.message}</Alert>
        ) : (
          errors.root && <Alert>{errors.root.message}</Alert>
        )}

        <Button type="submit" disabled={mutation.isPending || limit.active} className="wh-onb-cta">
          {mutation.isPending ? (
            "Linking…"
          ) : (
            <>
              Link {label} <Icon name="check" size={15} />
            </>
          )}
        </Button>
      </form>

      <Link to="/login" className="wh-back-link">
        Cancel
      </Link>
    </>
  );
};

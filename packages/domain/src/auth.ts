import { z } from "zod";
import { AuthenticatedUserSchema } from "./user";

export const LoginRequestSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  device_name: z.string().optional(),
});

export const LoginSuccessSchema = z.object({
  status: z.literal("authenticated"),
  user: AuthenticatedUserSchema,
  token: z.string(),
  token_type: z.literal("Bearer"),
  device_id: z.string().uuid(),
});

export const Login2FARequiredSchema = z.object({
  status: z.literal("two_factor_required"),
  challenge_token: z.string(),
  token_type: z.literal("Bearer"),
  expires_in: z.number(),
});

export const LoginResponseSchema = z.discriminatedUnion("status", [
  LoginSuccessSchema,
  Login2FARequiredSchema,
]);

export const RegisterStartRequestSchema = z
  .object({
    email: z.string().email(),
    password: z.string().min(8, "At least 8 characters"),
    password_confirmation: z.string().min(8, "At least 8 characters"),
  })
  .refine((d) => d.password === d.password_confirmation, {
    path: ["password_confirmation"],
    message: "Passwords do not match",
  });

export const RegisterStartResponseSchema = z.object({
  registration_token: z.string(),
  token_type: z.literal("Bearer"),
  expires_in: z.number(),
  email: z.string().email(),
});

export const RegisterVerifyEmailRequestSchema = z.object({
  otp: z.string().regex(/^\d{6}$/, "Enter the 6-digit code"),
});

export const RegisterVerifyEmailResponseSchema = z.object({
  status: z.literal("pending_profile"),
});

export const RegisterProfileRequestSchema = z.object({
  name: z.string().min(3, "At least 3 characters").max(32, "Up to 32 characters"),
  tag: z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]{4,31}$/, "5–32 chars · letter first · a–z, 0–9, _"),
  device_name: z.string().max(128),
});

export const RegisterProfileResponseSchema = LoginSuccessSchema;

export const SuggestTagResponseSchema = z.object({
  suggestions: z.array(z.string()),
});

export const LoginAccountInactiveSchema = z.object({
  message: z.string(),
  status: z.enum(["pending_email", "pending_profile"]),
});

export const TwoFactorVerifyRequestSchema = z
  .object({
    code: z
      .string()
      .regex(/^\d{6}$/, "Enter the 6-digit code")
      .optional()
      .or(z.literal("")),
    recovery_code: z.string().min(1).optional().or(z.literal("")),
    device_name: z.string().max(128),
  })
  .refine((d) => !!d.code || !!d.recovery_code, {
    path: ["code"],
    message: "Enter a code or recovery code",
  });

export const TwoFactorEnableResponseSchema = z.object({
  secret: z.string(),
  qr_uri: z.string(),
});

export const TwoFactorConfirmRequestSchema = z.object({
  otp: z.string().regex(/^\d{6}$/, "Enter the 6-digit code"),
});

export const RecoveryCodesResponseSchema = z.object({
  recovery_codes: z.array(z.string()),
});

export const TwoFactorDisableRequestSchema = z.object({
  password: z.string().min(1, "Enter your password"),
});

const newPasswordFields = {
  password: z.string().min(8, "At least 8 characters"),
  password_confirmation: z.string().min(1, "Repeat the new password"),
};

const passwordsMatch = (d: { password: string; password_confirmation: string }) =>
  d.password === d.password_confirmation;

const mismatch = { path: ["password_confirmation"], message: "Passwords do not match" };

export const ChangePasswordRequestSchema = z
  .object({ current_password: z.string().min(1, "Enter your current password"), ...newPasswordFields })
  .refine(passwordsMatch, mismatch);

export const NewPasswordFormSchema = z.object(newPasswordFields).refine(passwordsMatch, mismatch);

export const SetPasswordRequestSchema = z
  .object({ otp: z.string().regex(/^\d{6}$/, "Enter the 6-digit code"), ...newPasswordFields })
  .refine(passwordsMatch, mismatch);

export const ForgotPasswordRequestSchema = z.object({
  email: z.string().email(),
});

export const ResetPasswordRequestSchema = z
  .object({
    token: z.string().min(1),
    email: z.string().email(),
    password: z.string().min(8, "At least 8 characters"),
    password_confirmation: z.string().min(8, "At least 8 characters"),
  })
  .refine((d) => d.password === d.password_confirmation, {
    path: ["password_confirmation"],
    message: "Passwords do not match",
  });

export const MessageResponseSchema = z.object({ message: z.string() });

export const OAuthProviderSchema = z.enum(["google", "github"]);

export const OAuthRedirectResponseSchema = z.object({ url: z.string().url() });

export const OAuthLinkRequiredSchema = z.object({
  status: z.literal("link_required"),
  link_token: z.string(),
  token_type: z.literal("Bearer"),
  expires_in: z.number(),
});

export const OAuthPendingRegistrationSchema = z.object({
  status: z.enum(["pending_email", "pending_profile"]),
  registration_token: z.string(),
  token_type: z.literal("Bearer"),
  expires_in: z.number(),
});

export const OAuthCallbackResponseSchema = z.discriminatedUnion("status", [
  LoginSuccessSchema,
  Login2FARequiredSchema,
  OAuthPendingRegistrationSchema,
  OAuthLinkRequiredSchema,
]);

export const OAuthConfirmLinkResponseSchema = z.discriminatedUnion("status", [
  LoginSuccessSchema,
  Login2FARequiredSchema,
  OAuthPendingRegistrationSchema,
]);

export const OAuthConfirmLinkRequestSchema = z.object({
  password: z.string().min(1),
  device_name: z.string().max(128),
});

export const OAuthIdentitySchema = z.object({
  id: z.string().uuid(),
  provider: OAuthProviderSchema,
  email: z.string().nullable(),
  linkedAt: z.string().datetime({ offset: true }),
  canUnlink: z.boolean(),
});

export const OAuthIdentityListResponseSchema = z.object({
  data: z.array(OAuthIdentitySchema),
});

export type LoginRequest = z.infer<typeof LoginRequestSchema>;
export type LoginSuccess = z.infer<typeof LoginSuccessSchema>;
export type Login2FARequired = z.infer<typeof Login2FARequiredSchema>;
export type LoginResponse = z.infer<typeof LoginResponseSchema>;
export type RegisterStartRequest = z.infer<typeof RegisterStartRequestSchema>;
export type RegisterStartResponse = z.infer<typeof RegisterStartResponseSchema>;
export type RegisterVerifyEmailRequest = z.infer<typeof RegisterVerifyEmailRequestSchema>;
export type RegisterProfileRequest = z.infer<typeof RegisterProfileRequestSchema>;
export type RegisterProfileResponse = z.infer<typeof RegisterProfileResponseSchema>;
export type SuggestTagResponse = z.infer<typeof SuggestTagResponseSchema>;
export type LoginAccountInactive = z.infer<typeof LoginAccountInactiveSchema>;
export type TwoFactorVerifyRequest = z.infer<typeof TwoFactorVerifyRequestSchema>;
export type TwoFactorEnableResponse = z.infer<typeof TwoFactorEnableResponseSchema>;
export type TwoFactorConfirmRequest = z.infer<typeof TwoFactorConfirmRequestSchema>;
export type RecoveryCodesResponse = z.infer<typeof RecoveryCodesResponseSchema>;
export type TwoFactorDisableRequest = z.infer<typeof TwoFactorDisableRequestSchema>;
export type ForgotPasswordRequest = z.infer<typeof ForgotPasswordRequestSchema>;
export type ResetPasswordRequest = z.infer<typeof ResetPasswordRequestSchema>;
export type MessageResponse = z.infer<typeof MessageResponseSchema>;
export type OAuthRedirectResponse = z.infer<typeof OAuthRedirectResponseSchema>;
export type OAuthLinkRequired = z.infer<typeof OAuthLinkRequiredSchema>;
export type OAuthPendingRegistration = z.infer<typeof OAuthPendingRegistrationSchema>;
export type OAuthConfirmLinkRequest = z.infer<typeof OAuthConfirmLinkRequestSchema>;
export type OAuthCallbackResult = z.infer<typeof OAuthCallbackResponseSchema>;
export type OAuthConfirmLinkResult = z.infer<typeof OAuthConfirmLinkResponseSchema>;
export type OAuthProvider = z.infer<typeof OAuthProviderSchema>;
export type OAuthIdentity = z.infer<typeof OAuthIdentitySchema>;
export type ChangePasswordRequest = z.infer<typeof ChangePasswordRequestSchema>;
export type NewPasswordForm = z.infer<typeof NewPasswordFormSchema>;
export type SetPasswordRequest = z.infer<typeof SetPasswordRequestSchema>;

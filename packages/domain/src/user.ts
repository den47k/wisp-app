import { z } from "zod";

export const AvatarSchema = z
  .object({
    original: z.string(),
    medium: z.string(),
    small: z.string(),
  })
  .nullish();

export const UserSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  tag: z.string(),
  avatar: AvatarSchema,
});

export const AuthenticatedUserSchema = UserSchema.extend({
  email: z.string().email(),
  isEmailVerified: z.boolean(),
  twoFactorEnabled: z.boolean(),
  hasPassword: z.boolean(),
});

export const AuthenticatedUserResponseSchema = z.object({
  data: AuthenticatedUserSchema,
});

export const UpdateProfileRequestSchema = z.object({
  name: z.string().trim().min(3, "At least 3 characters").max(32, "Up to 32 characters"),
});

export const UpdateProfileResponseSchema = z.object({
  name: z.string(),
});

export const UpdateAvatarResponseSchema = z.object({
  avatar: z.object({
    original: z.string(),
    medium: z.string(),
    small: z.string(),
  }),
});

export const SearchUsersResponseSchema = z.object({
  data: z.array(UserSchema),
});

export type Avatar = z.infer<typeof AvatarSchema>;
export type User = z.infer<typeof UserSchema>;
export type AuthenticatedUser = z.infer<typeof AuthenticatedUserSchema>;
export type UpdateProfileRequest = z.infer<typeof UpdateProfileRequestSchema>;
export type UpdateProfileResponse = z.infer<typeof UpdateProfileResponseSchema>;
export type UpdateAvatarResponse = z.infer<typeof UpdateAvatarResponseSchema>;
export type SearchUsersResponse = z.infer<typeof SearchUsersResponseSchema>;

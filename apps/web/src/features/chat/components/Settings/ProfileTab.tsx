import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { UpdateProfileRequestSchema, type UpdateProfileRequest } from "@chat/domain";
import { Alert, Avatar, Button, Icon, LinkButton } from "@chat/ui";
import { api } from "@/lib/api";
import { useAuthStore } from "@/stores/auth";
import { avatarFileError } from "@/lib/files";
import { errorMessage, isValidationError, requestErrorMessage } from "@/lib/errors";

export const ProfileTab = () => {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty },
  } = useForm<UpdateProfileRequest>({
    resolver: zodResolver(UpdateProfileRequestSchema),
    defaultValues: { name: user?.name ?? "" },
  });

  useEffect(() => {
    reset({ name: user?.name ?? "" });
  }, [user?.name, reset]);

  const updateName = useMutation({
    mutationFn: (body: UpdateProfileRequest) => api.users.update(user!.id, body),
    onSuccess: ({ name }) => {
      const current = useAuthStore.getState().user;
      if (current) setUser({ ...current, name });
    },
    onError: (e) => {
      if (isValidationError(e)) setError("name", { message: errorMessage(e) });
    },
  });

  const uploadAvatar = useMutation({
    mutationFn: (file: File) => api.users.uploadAvatar(user!.id, file),
    onSuccess: ({ avatar }) => {
      const current = useAuthStore.getState().user;
      if (current) setUser({ ...current, avatar });
    },
    onError: (e) => {
      if (isValidationError(e)) setAvatarError(errorMessage(e));
    },
  });

  const deleteAvatar = useMutation({
    mutationFn: () => api.users.deleteAvatar(user!.id),
    onSuccess: () => {
      const current = useAuthStore.getState().user;
      if (current) setUser({ ...current, avatar: null });
    },
    onError: (e) => {
      if (isValidationError(e)) setAvatarError(errorMessage(e));
    },
  });

  const onPickFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    updateName.reset();
    uploadAvatar.reset();
    deleteAvatar.reset();
    const error = avatarFileError(file);
    setAvatarError(error);
    if (error) return;
    uploadAvatar.mutate(file);
  };

  const removeAvatar = () => {
    setAvatarError(null);
    updateName.reset();
    uploadAvatar.reset();
    deleteAvatar.mutate();
  };

  const saveName = (body: UpdateProfileRequest) => {
    setAvatarError(null);
    uploadAvatar.reset();
    deleteAvatar.reset();
    updateName.mutate(body);
  };

  const avatarBusy = uploadAvatar.isPending || deleteAvatar.isPending;
  const requestError =
    requestErrorMessage(updateName.error) ??
    requestErrorMessage(uploadAvatar.error) ??
    requestErrorMessage(deleteAvatar.error);

  return (
    <div>
      <h3 className="wh-settings-h">Profile</h3>
      <div className="wh-settings-row wh-settings-row--avatar">
        <Avatar
          size={72}
          name={user?.name ?? "You"}
          src={user?.avatar?.medium}
          seed={user?.id}
        />
        <div className="wh-profile-avatar">
          <div className="wh-profile-avatar-actions">
            <Button
              variant="ghost"
              size="auto"
              onClick={() => fileRef.current?.click()}
              disabled={avatarBusy}
              leading={<Icon name="camera" size={14} />}
            >
              {uploadAvatar.isPending ? "Uploading…" : "Upload photo"}
            </Button>
            {user?.avatar && (
              <LinkButton tone="danger" onClick={removeAvatar} disabled={avatarBusy}>
                {deleteAvatar.isPending ? "Removing…" : "Remove"}
              </LinkButton>
            )}
          </div>
          <div className="wh-settings-desc">JPG, PNG, GIF or WebP</div>
          {avatarError && <div className="wh-err">{avatarError}</div>}
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={onPickFile} />
        </div>
      </div>

      <form onSubmit={handleSubmit(saveName)} noValidate>
        <div className="wh-fields">
          <div className="wh-field">
            <label className="wh-label" htmlFor="profile-name">
              Display name
            </label>
            <div className={"wh-input-wrap" + (errors.name ? " is-err" : "")}>
              <Icon name="user" size={16} />
              <input id="profile-name" autoComplete="name" {...register("name")} />
            </div>
            {errors.name && <div className="wh-err">{errors.name.message}</div>}
          </div>
          <div className="wh-field">
            <label className="wh-label" htmlFor="profile-tag">
              Username
            </label>
            <div className="wh-input-wrap is-readonly">
              <span className="wh-input-prefix">@</span>
              <input id="profile-tag" value={user?.tag ?? ""} readOnly />
            </div>
            <div className="wh-settings-desc">Usernames can't be changed.</div>
          </div>
        </div>
        {requestError && <Alert className="wh-settings-alert">{requestError}</Alert>}
        <div className="wh-settings-actions">
          <Button type="submit" variant="primary" size="auto" disabled={!isDirty || updateName.isPending}>
            {updateName.isPending ? "Saving…" : "Save"}
          </Button>
        </div>
      </form>
    </div>
  );
};

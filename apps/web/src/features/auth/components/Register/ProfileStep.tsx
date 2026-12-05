import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import {
  RegisterProfileRequestSchema,
  type LoginSuccess,
  type RegisterProfileRequest,
} from "@chat/domain";
import { Alert, Avatar, Button, Icon, LinkButton } from "@chat/ui";
import { api } from "@/lib/api";
import { avatarFileError, firstFrameUrl } from "@/lib/files";
import { errorMessage } from "@/lib/errors";
import { toastError } from "@/stores/toasts";
import { deviceName } from "../../utils/deviceName";

interface ProfileStepProps {
  token: string;
  onDone: (token: string, user: LoginSuccess["user"]) => void;
}

export const ProfileStep = ({ token, onDone }: ProfileStepProps) => {
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
    setError,
  } = useForm<RegisterProfileRequest>({
    resolver: zodResolver(RegisterProfileRequestSchema),
    defaultValues: { name: "", tag: "", device_name: deviceName() },
  });

  const name = watch("name") ?? "";
  const tag = watch("tag") ?? "";
  const [suggestionsTried, setSuggestionsTried] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!photo) {
      setPhotoUrl(null);
      return;
    }
    let url: string | null = null;
    let cancelled = false;
    void firstFrameUrl(photo)
      .then((frame) => {
        url = frame;
        if (cancelled) URL.revokeObjectURL(frame);
        else setPhotoUrl(frame);
      })
      .catch(() => setPhotoUrl(null));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [photo]);

  const onPickPhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const error = avatarFileError(file);
    setPhotoError(error);
    if (!error) setPhoto(file);
  };

  const submit = useMutation({
    mutationFn: async (data: RegisterProfileRequest) => {
      const res = await api.auth.registerProfile(data, token);
      if (!photo) return res;
      try {
        const { avatar } = await api.users.uploadAvatar(res.user.id, photo, res.token);
        return { ...res, user: { ...res.user, avatar } };
      } catch {
        toastError("Photo wasn't uploaded", "Your account is ready. You can add a photo in Settings.");
        return res;
      }
    },
    onSuccess: (res) => onDone(res.token, res.user),
    onError: (e: Error) => setError("root", { message: errorMessage(e) }),
  });

  const suggest = useMutation({
    mutationFn: () => api.auth.suggestTag(token),
    meta: { errorTitle: "Couldn't suggest a tag" },
    onSuccess: (res) => {
      if (!tag && res.suggestions.length > 0) {
        setValue("tag", res.suggestions[0]!, { shouldValidate: false });
      }
    },
  });

  useEffect(() => {
    if (!suggestionsTried && name.trim().length >= 2 && !tag) {
      setSuggestionsTried(true);
      suggest.mutate();
    }
  }, [name, tag, suggestionsTried, suggest]);

  return (
    <>
      <h2 className="wh-onb-h wh-onb-h--sm">Make it yours</h2>
      <p className="wh-onb-tag wh-onb-tag--sm">This is how friends will see you.</p>

      <div className="wh-onb-av-stack">
        <Avatar size={80} name={name || "·"} src={photoUrl} gradientIdx={0} />
        <div className="wh-onb-av-actions">
          <LinkButton
            leading={<Icon name="camera" size={13} />}
            onClick={() => fileRef.current?.click()}
            disabled={submit.isPending}
          >
            {photo ? "Change photo" : "Add photo"}
          </LinkButton>
          {photo && (
            <LinkButton tone="danger" onClick={() => setPhoto(null)} disabled={submit.isPending}>
              Remove
            </LinkButton>
          )}
        </div>
        {photoError && <div className="wh-err">{photoError}</div>}
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={onPickPhoto} />
      </div>

      <form
        onSubmit={handleSubmit((d) => submit.mutate(d))}
        style={{ width: "100%", display: "flex", flexDirection: "column" }}
        noValidate
      >
        <div className="wh-field">
          <div className={"wh-input-wrap" + (errors.name ? " is-err" : "")}>
            <input
              type="text"
              autoComplete="name"
              placeholder="Your name"
              autoFocus
              {...register("name")}
            />
          </div>
          {errors.name && <div className="wh-err">{errors.name.message}</div>}
        </div>

        <div className="wh-field">
          <div className={"wh-input-wrap" + (errors.tag ? " is-err" : "")}>
            <span className="wh-input-prefix">@</span>
            <input
              type="text"
              autoComplete="username"
              placeholder="username"
              maxLength={32}
              {...register("tag")}
            />
          </div>
          {errors.tag && <div className="wh-err">{errors.tag.message}</div>}
        </div>

        <input type="hidden" {...register("device_name")} />

        {errors.root && <Alert>{errors.root.message}</Alert>}

        <Button type="submit" disabled={submit.isPending} className="wh-onb-cta">
          {submit.isPending ? (
            "Finishing…"
          ) : (
            <>
              Enter Whisp <Icon name="arrow" size={15} />
            </>
          )}
        </Button>
      </form>
    </>
  );
};

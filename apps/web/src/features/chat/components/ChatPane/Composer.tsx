import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ChangeEvent,
  type KeyboardEvent,
} from "react";
import { Icon, IconButton, cn } from "@chat/ui";
import type { MessagePreview } from "@chat/domain";
import { attachmentFileError, formatBytes } from "@/lib/files";
import { ReplyQuote } from "./ReplyQuote";

interface ComposerProps {
  placeholder: string;
  onSend: (text: string, file: File | null) => void | Promise<unknown>;
  disabled?: boolean;
  value?: string;
  onChange?: (v: string) => void;
  onDraftChange?: (text: string) => void;
  submitLabel?: string;
  onCancel?: () => void;
  focusKey?: string;
  allowEmpty?: boolean;
  allowAttachment?: boolean;
  uploadProgress?: number | null;
  retryKey?: number;
  cooldown?: { remain: number; progress: number } | null;
  replyingTo?: MessagePreview | null;
  onCancelReply?: () => void;
}

export const Composer = ({
  placeholder,
  onSend,
  disabled = false,
  value,
  onChange,
  onDraftChange,
  submitLabel,
  onCancel,
  focusKey,
  allowEmpty = false,
  allowAttachment = false,
  uploadProgress = null,
  retryKey = 0,
  cooldown = null,
  replyingTo = null,
  onCancelReply,
}: ComposerProps) => {
  const controlled = value !== undefined;
  const [internal, setInternal] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [nudge, setNudge] = useState(0);
  const draft = controlled ? value : internal;
  const ref = useRef<HTMLTextAreaElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const ta = ref.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${Math.min(140, ta.scrollHeight)}px`;
  }, [draft]);

  useEffect(() => {
    if (disabled) return;
    ref.current?.focus();
  }, [focusKey, disabled]);

  useEffect(() => {
    setFile(null);
    setFileError(null);
  }, [focusKey]);

  useEffect(() => {
    if (replyingTo) ref.current?.focus();
  }, [replyingTo?.id]);

  useEffect(() => {
    if (!file || !file.type.startsWith("image/")) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const setDraft = (next: string) => {
    if (controlled) onChange?.(next);
    else setInternal(next);
    onDraftChange?.(next);
  };

  const blocked = cooldown !== null;
  const ready =
    !disabled && !blocked && (allowEmpty || draft.trim().length > 0 || file !== null);

  const submit = async () => {
    if (blocked) {
      setNudge((n) => n + 1);
      return;
    }
    if (!ready) return;
    const text = draft.trim();
    try {
      await onSend(text, file);
      setFile(null);
      if (!controlled) setInternal("");
    } catch {
      return;
    } finally {
      ref.current?.focus();
    }
  };

  useEffect(() => {
    if (retryKey > 0) void submit();
  }, [retryKey]);

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void submit();
    } else if (e.key === "Escape" && onCancel) {
      e.preventDefault();
      onCancel();
    } else if (e.key === "Escape" && replyingTo && onCancelReply) {
      e.preventDefault();
      onCancelReply();
    }
  };

  const onPickFile = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    e.target.value = "";
    if (!picked) return;
    const error = attachmentFileError(picked);
    setFileError(error);
    if (error) return;
    setFile(picked);
    ref.current?.focus();
  };

  const label = submitLabel ?? "Send";
  const uploading = file !== null && uploadProgress !== null;

  return (
    <div className="wh-composer-wrap">
      {cooldown && (
        <div className="wh-rl" role="alert" key={nudge} data-nudge={nudge ? "y" : "n"}>
          <div className="wh-rl-ico">
            <Icon name="clock" size={14} stroke={1.8} />
          </div>
          <div className="wh-rl-ttl">Easy there, you're sending too fast</div>
        </div>
      )}
      {replyingTo && (
        <div className="wh-composer-reply">
          <Icon name="reply" size={15} />
          <ReplyQuote preview={replyingTo} />
          <IconButton icon="x" label="Cancel reply" size={14} onClick={onCancelReply} />
        </div>
      )}
      {(file || fileError) && (
        <div className="wh-composer-attach">
          {file && (
            <div className="wh-file-chip">
              {previewUrl ? (
                <img className="wh-file-chip-thumb" src={previewUrl} alt="" />
              ) : (
                <span className="wh-file-chip-icon">
                  <Icon name="paperclip" size={16} />
                </span>
              )}
              <div className="wh-file-chip-body">
                <span className="wh-file-chip-name">{file.name}</span>
                <span className="wh-file-chip-meta">
                  {uploading ? `Uploading… ${Math.round(uploadProgress * 100)}%` : formatBytes(file.size)}
                </span>
                {uploading && (
                  <span className="wh-file-chip-progress">
                    <span style={{ width: `${Math.round(uploadProgress * 100)}%` }} />
                  </span>
                )}
              </div>
              {!uploading && (
                <IconButton icon="x" label="Remove file" size={14} onClick={() => setFile(null)} />
              )}
            </div>
          )}
          {fileError && <div className="wh-err">{fileError}</div>}
        </div>
      )}
      <div className={cn("wh-composer", blocked && "is-limited")}>
        {allowAttachment && (
          <>
            <IconButton
              icon="paperclip"
              label="Attach"
              size={16}
              onClick={() => fileRef.current?.click()}
              disabled={disabled}
            />
            <input ref={fileRef} type="file" hidden onChange={onPickFile} />
          </>
        )}
        <textarea
          ref={ref}
          rows={1}
          placeholder={file ? "Add a caption…" : placeholder}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKey}
          disabled={disabled}
        />
        {onCancel && (
          <button
            type="button"
            className="wh-composer-cancel"
            onClick={onCancel}
            title="Cancel"
            aria-label="Cancel"
          >
            <Icon name="x" size={16} />
          </button>
        )}
        {cooldown ? (
          <button
            type="button"
            className="wh-send wh-send--cool"
            style={{ "--p": cooldown.progress } as CSSProperties}
            onClick={() => void submit()}
            title={`Try again in ${cooldown.remain}s`}
            aria-label={`Try again in ${cooldown.remain}s`}
          >
            <span>{cooldown.remain}</span>
          </button>
        ) : (
          <button
            type="button"
            className={cn("wh-send", ready && "is-ready")}
            onClick={() => void submit()}
            disabled={!ready}
            title={label}
            aria-label={label}
          >
            <Icon name="send" size={16} />
          </button>
        )}
      </div>
    </div>
  );
};

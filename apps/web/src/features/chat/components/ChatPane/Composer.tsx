import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from "react";
import { Icon, IconButton, cn } from "@chat/ui";
import { MAX_ATTACHMENT_BYTES, formatBytes } from "../../utils/files";

interface ComposerProps {
  placeholder: string;
  onSend: (text: string, file: File | null) => void | Promise<unknown>;
  disabled?: boolean;
  value?: string;
  onChange?: (v: string) => void;
  submitLabel?: string;
  onCancel?: () => void;
  focusKey?: string;
  allowEmpty?: boolean;
  allowAttachment?: boolean;
  uploadProgress?: number | null;
}

export const Composer = ({
  placeholder,
  onSend,
  disabled = false,
  value,
  onChange,
  submitLabel,
  onCancel,
  focusKey,
  allowEmpty = false,
  allowAttachment = false,
  uploadProgress = null,
}: ComposerProps) => {
  const controlled = value !== undefined;
  const [internal, setInternal] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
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
  };

  const ready = !disabled && (allowEmpty || draft.trim().length > 0 || file !== null);

  const submit = async () => {
    if (!ready) return;
    const text = draft.trim();
    if (!file) {
      onSend(text, null);
      if (!controlled) setInternal("");
      ref.current?.focus();
      return;
    }
    try {
      await onSend(text, file);
      setFile(null);
      if (!controlled) setInternal("");
    } catch {
      return;
    }
    ref.current?.focus();
  };

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void submit();
    } else if (e.key === "Escape" && onCancel) {
      e.preventDefault();
      onCancel();
    }
  };

  const onPickFile = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    e.target.value = "";
    if (!picked) return;
    if (picked.size > MAX_ATTACHMENT_BYTES) {
      setFileError("Files can be up to 25 MB");
      return;
    }
    setFileError(null);
    setFile(picked);
    ref.current?.focus();
  };

  const label = submitLabel ?? "Send";
  const uploading = file !== null && uploadProgress !== null;

  return (
    <div className="wh-composer-wrap">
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
      <div className="wh-composer">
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
      </div>
    </div>
  );
};

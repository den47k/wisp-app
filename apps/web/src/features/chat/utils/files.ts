import type { AttachmentType } from "@chat/domain";

export const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;

export const formatBytes = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const attachmentLabel = (type: AttachmentType, name: string): string => {
  if (type === "image") return "Photo";
  if (type === "video") return "Video";
  if (type === "audio") return "Audio";
  return name;
};

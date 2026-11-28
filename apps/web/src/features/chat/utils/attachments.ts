import type { AttachmentType } from "@chat/domain";

export const attachmentLabel = (type: AttachmentType, name: string): string => {
  if (type === "image") return "Photo";
  if (type === "video") return "Video";
  if (type === "audio") return "Audio";
  return name;
};

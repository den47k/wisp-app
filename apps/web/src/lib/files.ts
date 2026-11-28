const KB = 1024;

const MAX_AVATAR_BYTES = 5120 * KB;
const MAX_ATTACHMENT_BYTES = 25600 * KB;

export const formatBytes = (bytes: number): string => {
  if (bytes < KB) return `${bytes} B`;
  if (bytes < KB * KB) return `${(bytes / KB).toFixed(0)} KB`;
  return `${(bytes / (KB * KB)).toFixed(1)} MB`;
};

export const avatarFileError = (file: File): string | null => {
  if (!file.type.startsWith("image/")) return "Choose an image file";
  if (file.size > MAX_AVATAR_BYTES) return `The image must be ${formatBytes(MAX_AVATAR_BYTES)} or smaller`;
  return null;
};

export const firstFrameUrl = (file: File, maxSide = 320): Promise<string> =>
  new Promise((resolve, reject) => {
    const source = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(source);
      canvas.toBlob((blob) => (blob ? resolve(URL.createObjectURL(blob)) : reject()), "image/png");
    };
    img.onerror = () => {
      URL.revokeObjectURL(source);
      reject();
    };
    img.src = source;
  });

export const attachmentFileError = (file: File): string | null => {
  if (file.size > MAX_ATTACHMENT_BYTES) return `Files can be up to ${formatBytes(MAX_ATTACHMENT_BYTES)}`;
  return null;
};

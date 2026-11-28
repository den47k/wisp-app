import { useEffect } from "react";
import { createPortal } from "react-dom";
import { IconButton } from "./IconButton";

interface LightboxProps {
  src: string | null;
  alt: string;
  onClose: () => void;
}

export const Lightbox = ({ src, alt, onClose }: LightboxProps) => {
  useEffect(() => {
    if (!src) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [src, onClose]);

  if (!src) return null;

  return createPortal(
    <div className="wh-lightbox" onClick={onClose}>
      <img className="wh-lightbox-img" src={src} alt={alt} onClick={(e) => e.stopPropagation()} />
      <IconButton className="wh-lightbox-close" icon="x" label="Close" size={18} onClick={onClose} />
    </div>,
    document.body,
  );
};

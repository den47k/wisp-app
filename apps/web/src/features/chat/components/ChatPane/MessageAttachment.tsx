import { useState } from "react";
import { Icon, Lightbox } from "@chat/ui";
import type { MessageAttachment as Attachment } from "@chat/domain";
import { formatBytes } from "../../utils/files";

const VIDEO_MAX_WIDTH = 360;
const VIDEO_MAX_HEIGHT = 300;

const videoBoxWidth = (ratio: number) => Math.min(VIDEO_MAX_WIDTH, VIDEO_MAX_HEIGHT * ratio);

export const MessageAttachment = ({ attachment }: { attachment: Attachment }) => {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [videoRatio, setVideoRatio] = useState<number | null>(null);
  const { data, urls } = attachment;

  if (data.type === "image") {
    return (
      <>
        <button type="button" className="wh-msg-media" onClick={() => setLightboxOpen(true)}>
          <img src={urls.thumbnail ?? urls.original} alt={data.original_name} loading="lazy" />
        </button>
        <Lightbox
          src={lightboxOpen ? urls.original : null}
          alt={data.original_name}
          onClose={() => setLightboxOpen(false)}
        />
      </>
    );
  }

  if (data.type === "video") {
    return (
      <div
        className="wh-msg-video"
        style={
          videoRatio ? { width: videoBoxWidth(videoRatio), aspectRatio: videoRatio } : undefined
        }
      >
        <video
          src={urls.original}
          controls
          preload="metadata"
          onLoadedMetadata={(e) => {
            const { videoWidth, videoHeight } = e.currentTarget;
            if (videoWidth && videoHeight) setVideoRatio(videoWidth / videoHeight);
          }}
        />
      </div>
    );
  }

  if (data.type === "audio") {
    return <audio className="wh-msg-audio" src={urls.original} controls preload="metadata" />;
  }

  return (
    <a className="wh-file-card" href={urls.original} download={data.original_name}>
      <span className="wh-file-card-icon">
        <Icon name="download" size={16} />
      </span>
      <span className="wh-file-card-body">
        <span className="wh-file-card-name">{data.original_name}</span>
        <span className="wh-file-card-meta">{formatBytes(data.size)}</span>
      </span>
    </a>
  );
};

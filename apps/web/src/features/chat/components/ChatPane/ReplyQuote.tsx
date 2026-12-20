import type { MessagePreview } from "@chat/domain";
import { cn } from "@chat/ui";
import { attachmentLabel } from "../../utils/attachments";

interface Props {
  preview: MessagePreview | null;
  className?: string;
  onClick?: () => void;
}

export const ReplyQuote = ({ preview, className, onClick }: Props) => {
  if (!preview) {
    return (
      <div className={cn("wh-reply-quote", "is-deleted", className)}>
        <span className="wh-reply-quote-text">Deleted message</span>
      </div>
    );
  }

  const { attachment } = preview;
  const thumb =
    attachment?.data.type === "image" ? (attachment.urls.thumbnail ?? attachment.urls.original) : null;
  const text =
    preview.content ||
    (attachment ? attachmentLabel(attachment.data.type, attachment.data.original_name) : "");

  const body = (
    <>
      {thumb && <img className="wh-reply-quote-thumb" src={thumb} alt="" loading="lazy" />}
      <span className="wh-reply-quote-body">
        <span className="wh-reply-quote-who">{preview.sender.name}</span>
        <span className="wh-reply-quote-text">{text}</span>
      </span>
    </>
  );

  if (!onClick) return <div className={cn("wh-reply-quote", className)}>{body}</div>;

  return (
    <button type="button" className={cn("wh-reply-quote", "is-clickable", className)} onClick={onClick}>
      {body}
    </button>
  );
};

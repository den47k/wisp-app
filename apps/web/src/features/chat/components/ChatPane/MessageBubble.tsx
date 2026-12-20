import { useState, type MouseEvent } from "react";
import { Avatar, cn, type PopoverAnchor } from "@chat/ui";
import type { Conversation, Message } from "@chat/domain";
import { useAuthStore } from "@/stores/auth";
import { formatTime } from "../../utils/time";
import { MessageActions, type MessageAction } from "./MessageActions";
import { MessageAttachment } from "./MessageAttachment";
import { ReplyQuote } from "./ReplyQuote";

interface Props {
  message: Message;
  prev?: Message;
  next?: Message;
  conversation: Conversation;
  flash?: boolean;
  onEdit?: (msg: Message) => void;
  onDelete?: (msg: Message) => void;
  onReply?: (msg: Message) => void;
  onJumpTo?: (messageId: string) => void;
}

const sameSender = (a?: Message, b?: Message) => !!a && !!b && a.sender?.id === b.sender?.id;

export const MessageBubble = ({
  message: m,
  prev,
  next,
  conversation: convo,
  flash,
  onEdit,
  onDelete,
  onReply,
  onJumpTo,
}: Props) => {
  const currentUserId = useAuthStore((s) => s.user?.id);
  const isMe = !!currentUserId && m.sender?.id === currentUserId;
  const groupWithPrev = sameSender(prev, m);
  const groupWithNext = sameSender(next, m);
  const isGroup = convo.type === "group";
  const showAvatar = !isMe && !groupWithNext && isGroup;
  const showWho = !isMe && isGroup && !groupWithPrev;
  const senderName = m.sender?.name ?? "";
  const edited = m.updatedAt !== m.createdAt;

  const [anchor, setAnchor] = useState<PopoverAnchor | null>(null);

  const openMenu = (e: MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    setAnchor({ x: e.clientX, y: e.clientY });
  };

  const handleAction = (a: MessageAction) => {
    switch (a) {
      case "copy":
        if (m.content) void navigator.clipboard?.writeText(m.content);
        break;
      case "edit":
        onEdit?.(m);
        break;
      case "delete":
        onDelete?.(m);
        break;
      case "reply":
        onReply?.(m);
        break;
    }
  };

  return (
    <div
      className={cn(
        "wh-msg",
        isMe ? "wh-msg--me" : "wh-msg--them",
        groupWithNext && "wh-msg--grouped",
        anchor && "wh-msg--menu-open",
        flash && "wh-msg--flash",
      )}
      data-message-id={m.id}
    >
      {!isMe && (
        <div className="wh-msg-avatar">
          {showAvatar && (
            <Avatar
              size={28}
              name={senderName}
              src={m.sender?.avatar?.small}
              seed={m.sender?.id ?? convo.id}
            />
          )}
        </div>
      )}
      <div className="wh-msg-col">
        {showWho && <div className="wh-msg-who">{senderName}</div>}
        <div className="wh-bubble-wrap" onContextMenu={openMenu}>
          <div
            className={cn(
              "wh-bubble",
              isMe && "wh-bubble--me",
              groupWithPrev && "wh-bubble--cont-top",
              groupWithNext && "wh-bubble--cont-bot",
              m.attachment && "wh-bubble--attachment",
            )}
          >
            {m.parentId && (
              <ReplyQuote
                preview={m.replyTo ?? null}
                onClick={m.replyTo ? () => onJumpTo?.(m.parentId as string) : undefined}
              />
            )}
            {m.attachment && <MessageAttachment attachment={m.attachment} />}
            {m.content && <span className="wh-bubble-text">{m.content}</span>}
          </div>
          <MessageActions
            isMe={isMe}
            canCopy={!!m.content}
            anchor={anchor}
            onClose={() => setAnchor(null)}
            onAction={handleAction}
          />
        </div>
        {!groupWithNext && (
          <div className="wh-msg-meta">
            <span>{formatTime(m.createdAt)}</span>
            {edited && <span className="wh-msg-edited">· edited</span>}
          </div>
        )}
      </div>
    </div>
  );
};

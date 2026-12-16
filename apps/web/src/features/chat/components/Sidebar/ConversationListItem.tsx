import { Avatar, Badge, cn } from "@chat/ui";
import type { Conversation } from "@chat/domain";
import { formatRelative } from "../../utils/time";
import { attachmentLabel } from "../../utils/attachments";
import { useAuthStore } from "@/stores/auth";
import { selectIsOnline, usePresenceStore } from "@/stores/presence";
import { selectIsTyping, useTypingStore } from "@/stores/typing";

interface Props {
  conversation: Conversation;
  active: boolean;
  onSelect: () => void;
}

export const ConversationListItem = ({ conversation: c, active, onSelect }: Props) => {
  const title = c.title ?? "Untitled";
  const attachment = c.lastMessage?.attachment;
  const last =
    c.lastMessage?.content ??
    (attachment ? attachmentLabel(attachment.data.type, attachment.data.original_name) : "");
  const timeIso = c.lastMessage?.createdAt ?? c.updatedAt;
  const isGroup = c.type === "group";
  const currentUserId = useAuthStore((s) => s.user?.id);
  const otherUserId = c.participants.find((p) => p.id !== currentUserId)?.id;
  const online = usePresenceStore(selectIsOnline(c.id, otherUserId));
  const typing = useTypingStore(selectIsTyping(c.id, otherUserId));

  return (
    <button type="button" className={cn("wh-convo", active && "is-active")} onClick={onSelect}>
      <Avatar
        size={38}
        name={title}
        src={c.avatar?.small}
        seed={c.id}
        group={isGroup}
        online={online}
      />
      <div className="wh-convo-body">
        <div className="wh-convo-top">
          <span className="wh-convo-name">{title}</span>
          <span className="wh-convo-time">{formatRelative(timeIso)}</span>
        </div>
        <div className="wh-convo-bot">
          <span className={cn("wh-convo-last", typing && "wh-convo-last--typing")}>
            {typing ? "typing…" : last}
          </span>
          {c.hasUnread && <Badge>•</Badge>}
        </div>
      </div>
    </button>
  );
};

import { Badge, Icon, cn } from "@chat/ui";

interface NewMessagesPillProps {
  count: number;
  onClick: () => void;
}

export const NewMessagesPill = ({ count, onClick }: NewMessagesPillProps) => (
  <button
    type="button"
    className={cn("wh-new-msgs", count === 0 && "wh-new-msgs--plain")}
    onClick={onClick}
    aria-label={
      count > 0
        ? `${count} new ${count === 1 ? "message" : "messages"}, jump to latest`
        : "Jump to latest"
    }
  >
    {count > 0 && <Badge>{count > 99 ? "99+" : count}</Badge>}
    <span>{count > 0 ? `New ${count === 1 ? "message" : "messages"}` : "Jump to latest"}</span>
    <Icon name="arrowDown" size={13} />
  </button>
);

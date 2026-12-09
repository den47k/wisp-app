import { Badge, Icon } from "@chat/ui";

interface NewMessagesPillProps {
  count: number;
  onClick: () => void;
}

export const NewMessagesPill = ({ count, onClick }: NewMessagesPillProps) => (
  <button
    type="button"
    className="wh-new-msgs"
    onClick={onClick}
    aria-label={`${count} new ${count === 1 ? "message" : "messages"}, jump to latest`}
  >
    <Badge>{count > 99 ? "99+" : count}</Badge>
    <span>New {count === 1 ? "message" : "messages"}</span>
    <Icon name="arrowDown" size={13} />
  </button>
);

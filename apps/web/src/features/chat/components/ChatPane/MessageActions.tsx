import { Icon, Popover, type PopoverAnchor } from "@chat/ui";

export type MessageAction = "reply" | "copy" | "edit" | "delete";

interface Props {
  isMe: boolean;
  canCopy: boolean;
  anchor: PopoverAnchor | null;
  onClose: () => void;
  onAction: (a: MessageAction) => void;
}

export const MessageActions = ({ isMe, canCopy, anchor, onClose, onAction }: Props) => {
  const act = (a: MessageAction) => {
    onAction(a);
    onClose();
  };

  if (!canCopy && !isMe) return null;

  return (
    <Popover anchor={anchor} onClose={onClose} className="wh-ma-ctx" role="menu">
      <div className="wh-ma-ctx-list">
        <button onClick={() => act("reply")}>
          <Icon name="reply" size={13} /> <span>Reply</span>
        </button>
        {canCopy && (
          <button onClick={() => act("copy")}>
            <Icon name="copy" size={13} /> <span>Copy text</span>
          </button>
        )}
        {isMe && (
          <>
            {canCopy && <div className="wh-ma-sep" />}
            <button onClick={() => act("edit")}>
              <Icon name="edit" size={13} /> <span>Edit message</span>
            </button>
            <button className="wh-ma-danger" onClick={() => act("delete")}>
              <Icon name="trash" size={13} /> <span>Delete…</span>
            </button>
          </>
        )}
      </div>
    </Popover>
  );
};

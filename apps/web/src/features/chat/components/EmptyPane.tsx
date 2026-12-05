import { Icon } from "@chat/ui";
import { useConversationsStore } from "@/stores/conversations";
import { useConnectionProblem } from "../hooks/useConnectionProblem";
import { refetchFailedQueries } from "../utils/refetchFailed";

export const EmptyPane = () => {
  const { visible: connectionProblem, online } = useConnectionProblem();
  const listError = useConversationsStore((s) =>
    s.status === "error" && s.items.length === 0 ? s.error : null,
  );

  if (!connectionProblem && !listError) {
    return (
      <section className="wh-chat">
        <div className="wh-chat-scroll">
          <div className="wh-day-sep">
            <span>Select a conversation</span>
          </div>
        </div>
      </section>
    );
  }

  const title = !online
    ? "You're offline"
    : connectionProblem
      ? "Can't reach Wisp"
      : "Couldn't load your chats";
  const description = !online
    ? "Your chats will load again once you're back online."
    : connectionProblem
      ? "Reconnecting… Your chats will load automatically."
      : (listError ?? "Something went wrong. Try again.");

  return (
    <section className="wh-chat">
      <div className="wh-chat-scroll">
        <div className="wh-sb-empty-state" role="status">
          <div className="wh-sb-empty-icon">
            <Icon name={connectionProblem ? "wifiOff" : "alert"} size={20} />
          </div>
          <div className="wh-sb-empty-title">{title}</div>
          <div className="wh-sb-empty-desc">{description}</div>
          <button
            type="button"
            className="wh-sb-empty-cta"
            onClick={() => void refetchFailedQueries()}
          >
            <Icon name="refresh" size={14} />
            <span>Try again</span>
          </button>
        </div>
      </div>
    </section>
  );
};

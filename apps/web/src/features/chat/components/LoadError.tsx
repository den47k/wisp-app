import { Icon, cn } from "@chat/ui";
import { errorMessage, isNetworkError } from "@/lib/errors";

interface LoadErrorProps {
  title: string;
  error?: unknown;
  description?: string;
  onRetry?: () => void;
  compact?: boolean;
  className?: string;
}

export const LoadError = ({
  title,
  error,
  description,
  onRetry,
  compact = false,
  className,
}: LoadErrorProps) => {
  const offline = isNetworkError(error);

  if (compact) {
    return (
      <div className={cn("wh-load-err", className)} role="alert">
        <span className={cn("wh-load-err-pill", onRetry && "wh-load-err-pill--action")}>
          <Icon name={offline ? "wifiOff" : "alert"} size={13} />
          <span>{title}</span>
          {onRetry && (
            <button type="button" className="wh-load-err-retry" onClick={onRetry}>
              Try again
            </button>
          )}
        </span>
      </div>
    );
  }

  return (
    <div className={cn("wh-sb-empty-state", className)} role="alert">
      <div className="wh-sb-empty-icon">
        <Icon name={offline ? "wifiOff" : "alert"} size={20} />
      </div>
      <div className="wh-sb-empty-title">{title}</div>
      <div className="wh-sb-empty-desc">{description ?? errorMessage(error)}</div>
      {onRetry && (
        <button type="button" className="wh-sb-empty-cta" onClick={onRetry}>
          <Icon name="refresh" size={14} />
          <span>Try again</span>
        </button>
      )}
    </div>
  );
};

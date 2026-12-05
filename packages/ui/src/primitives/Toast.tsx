import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "../cn";
import { Icon, type IconName } from "../icons";

export interface ToastItem {
  id: string;
  message: string;
  description?: string;
  tone?: "error" | "info";
  icon?: IconName;
  action?: { label: string; onClick: () => void };
}

interface ToastViewportProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

const GAP = 8;
const LEAVE_MS = 220;
const FALLBACK_HEIGHT = 56;

const durationOf = (t: ToastItem) => (t.action || t.tone === "error" ? 6000 : 3600);

interface ToastCardProps {
  toast: ToastItem;
  index: number;
  expanded: boolean;
  offset: number;
  frontHeight: number;
  leaving: boolean;
  onDismiss: (id: string) => void;
  onHeight: (id: string, height: number) => void;
}

const ToastCard = ({
  toast: t,
  index,
  expanded,
  offset,
  frontHeight,
  leaving,
  onDismiss,
  onHeight,
}: ToastCardProps) => {
  const ref = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    if (ref.current) onHeight(t.id, ref.current.offsetHeight);
  }, [t.id, t.message, t.description, onHeight]);

  const behind = index > 0 && !expanded;
  const hidden = !expanded && index >= 3;
  const y = expanded ? -offset : -index * 10;
  const scale = expanded ? 1 : 1 - index * 0.05;
  const icon = t.icon ?? (t.tone === "error" ? "alert" : undefined);

  return (
    <div
      className={cn("wh-tst", behind && "is-behind", leaving && "is-leaving")}
      style={{
        transform: `translateY(${y}px) scale(${scale})`,
        opacity: hidden ? 0 : 1,
        zIndex: 10 - index,
        pointerEvents: hidden ? "none" : undefined,
      }}
    >
      <div
        ref={ref}
        className={cn("wh-tst-card", t.tone === "error" && "wh-tst--danger")}
        style={behind && frontHeight ? { height: frontHeight } : undefined}
        role={t.tone === "error" ? "alert" : "status"}
      >
        {icon && (
          <div className="wh-tst-ico">
            <Icon name={icon} size={14} />
          </div>
        )}
        <div className="wh-tst-body">
          <div className="wh-tst-ttl">{t.message}</div>
          {t.description && <div className="wh-tst-sub">{t.description}</div>}
        </div>
        {t.action && (
          <button
            type="button"
            className="wh-tst-act"
            onClick={() => {
              t.action?.onClick();
              onDismiss(t.id);
            }}
          >
            {t.action.label}
          </button>
        )}
        <button
          type="button"
          className="wh-tst-x"
          title="Dismiss"
          aria-label="Dismiss"
          onClick={() => onDismiss(t.id)}
        >
          <Icon name="x" size={12} />
        </button>
        <span
          className="wh-tst-bar"
          style={{ animationDuration: `${durationOf(t)}ms` }}
          onAnimationEnd={() => onDismiss(t.id)}
        />
      </div>
    </div>
  );
};

export const ToastViewport = ({ toasts, onDismiss }: ToastViewportProps) => {
  const [hover, setHover] = useState(false);
  const [heights, setHeights] = useState<Record<string, number>>({});
  const [leaving, setLeaving] = useState<Record<string, true>>({});
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback(
    (id: string) => {
      if (timers.current.has(id)) return;
      setLeaving((m) => ({ ...m, [id]: true }));
      timers.current.set(
        id,
        setTimeout(() => {
          timers.current.delete(id);
          setLeaving(({ [id]: _, ...rest }) => rest);
          onDismiss(id);
        }, LEAVE_MS),
      );
    },
    [onDismiss],
  );

  const onHeight = useCallback(
    (id: string, h: number) => setHeights((m) => (m[id] === h ? m : { ...m, [id]: h })),
    [],
  );

  useEffect(() => {
    if (toasts.length === 0) setHover(false);
  }, [toasts.length]);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  if (toasts.length === 0) return null;

  const ordered = [...toasts].reverse();
  const visible = ordered.filter((t) => !leaving[t.id]);
  const frontHeight = visible[0] ? (heights[visible[0].id] ?? 0) : 0;
  const offsets: Record<string, number> = {};
  let total = 0;
  for (const t of visible) {
    offsets[t.id] = total;
    total += (heights[t.id] ?? FALLBACK_HEIGHT) + GAP;
  }

  return (
    <div
      className={cn("wh-tst-region", hover && "is-expanded")}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        height: hover ? total : frontHeight + Math.min(visible.length - 1, 2) * 10,
      }}
      aria-live="polite"
    >
      {ordered.map((t) => (
        <ToastCard
          key={t.id}
          toast={t}
          index={leaving[t.id] ? 0 : visible.indexOf(t)}
          expanded={hover}
          offset={offsets[t.id] ?? 0}
          frontHeight={frontHeight}
          leaving={!!leaving[t.id]}
          onDismiss={dismiss}
          onHeight={onHeight}
        />
      ))}
    </div>
  );
};

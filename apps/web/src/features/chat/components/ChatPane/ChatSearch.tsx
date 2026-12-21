import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";
import { Avatar, Icon, cn } from "@chat/ui";
import type { Message } from "@chat/domain";
import { errorMessage, isRateLimited } from "@/lib/errors";
import { useCooldown, type Cooldown } from "@/hooks/useCooldown";
import { MIN_SEARCH_QUERY, useMessageSearch } from "../../hooks/useMessageSearch";
import { highlightParts, snippetAround } from "../../utils/highlight";
import { formatDate } from "../../utils/time";
import { LoadError } from "../LoadError";

interface FieldProps {
  value: string;
  onChange: (value: string) => void;
  onFocus: () => void;
  onClose: () => void;
  limited?: boolean;
}

export const ChatSearchField = ({ value, onChange, onFocus, onClose, limited }: FieldProps) => {
  const ref = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    ref.current?.focus();
  }, []);

  return (
    <div className={cn("wh-input-wrap wh-input-wrap--sm wh-chat-search", limited && "is-limited")}>
      <Icon name="search" size={14} />
      <input
        ref={ref}
        value={value}
        placeholder="Search in chat…"
        aria-label="Search in chat"
        onChange={(e) => onChange(e.target.value)}
        onFocus={onFocus}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            onClose();
          }
        }}
      />
      <button
        type="button"
        className="wh-input-aff"
        onClick={onClose}
        title="Close search"
        aria-label="Close search"
      >
        <Icon name="x" size={14} />
      </button>
    </div>
  );
};

interface ResultsProps {
  conversationId: string;
  query: string;
  onPick: (message: Message) => void;
  onLimitedChange?: (limited: boolean) => void;
}

const formatCountdown = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export const ChatSearchResults = ({
  conversationId,
  query,
  onPick,
  onLimitedChange,
}: ResultsProps) => {
  const [limit, setLimit] = useState<Cooldown | null>(null);
  const [nudge, setNudge] = useState(0);
  const search = useMessageSearch(conversationId, query, limit !== null);
  const cooldown = useCooldown(limit, () => setLimit(null));
  const listRef = useRef<HTMLDivElement | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const items = search.data?.pages.flatMap((p) => p.items) ?? [];
  const { hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = search;

  useEffect(() => {
    const root = listRef.current;
    const sentinel = sentinelRef.current;
    if (!root || !sentinel || !hasNextPage || isFetchingNextPage || isFetchNextPageError) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) void fetchNextPage();
      },
      { root, rootMargin: "0px 0px 120px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage, items.length]);

  const limitedFor = isRateLimited(search.error) ? (search.error.retryAfter ?? 0) : 0;

  useEffect(() => {
    if (limitedFor <= 0) return;
    setLimit({ until: search.errorUpdatedAt + limitedFor * 1000, total: limitedFor * 1000 });
  }, [limitedFor, search.errorUpdatedAt]);

  const limited = limit !== null;
  const onLimitedChangeRef = useRef(onLimitedChange);
  onLimitedChangeRef.current = onLimitedChange;

  useEffect(() => {
    onLimitedChangeRef.current?.(limited);
    return () => onLimitedChangeRef.current?.(false);
  }, [limited]);
  const queryRef = useRef(query);

  useEffect(() => {
    if (queryRef.current !== query && limited) setNudge((n) => n + 1);
    queryRef.current = query;
  }, [query, limited]);

  if (cooldown) {
    return (
      <div
        className="wh-rl wh-chat-search-limit"
        role="alert"
        key={nudge}
        data-nudge={nudge ? "y" : "n"}
      >
        <div className="wh-rl-ico">
          <Icon name="clock" size={14} stroke={1.8} />
        </div>
        <div className="wh-rl-body">
          <div className="wh-rl-ttl">Easy there — you're searching too fast</div>
          <div className="wh-rl-sub">
            You can search again in <b>{formatCountdown(cooldown.remain)}</b>.
          </div>
        </div>
        <span className="wh-rl-bar" style={{ "--p": cooldown.progress } as CSSProperties} />
      </div>
    );
  }

  const failure =
    search.isError && !search.isFetching && !isFetchNextPageError && !limited ? search.error : null;

  let body;
  if (query.trim().length < MIN_SEARCH_QUERY) {
    body = <div className="wh-cmd-empty">Type at least {MIN_SEARCH_QUERY} characters</div>;
  } else if (failure) {
    body = (
      <LoadError
        compact
        title={errorMessage(failure, "Search failed.")}
        error={failure}
        onRetry={() => void search.refetch()}
      />
    );
  } else if (search.debouncing || search.isPending || limited || (search.isFetching && items.length === 0)) {
    body = <div className="wh-cmd-empty">Searching…</div>;
  } else if (items.length === 0) {
    body = <div className="wh-cmd-empty">No messages found</div>;
  } else {
    body = (
      <>
        {items.map((m) => (
          <button
            key={m.id}
            type="button"
            className="wh-chat-search-item"
            onClick={() => onPick(m)}
          >
            <Avatar size={28} name={m.sender.name} src={m.sender.avatar?.small} seed={m.sender.id} />
            <span className="wh-chat-search-body">
              <span className="wh-chat-search-meta">
                <span className="wh-chat-search-who">{m.sender.name}</span>
                <span>{formatDate(m.createdAt)}</span>
              </span>
              <span className="wh-chat-search-text">
                {highlightParts(snippetAround(m.content ?? "", search.query), search.query).map(
                  (part, i) =>
                    part.match ? <mark key={i}>{part.text}</mark> : <Fragment key={i}>{part.text}</Fragment>,
                )}
              </span>
            </span>
          </button>
        ))}
        {isFetchNextPageError && (
          <LoadError compact title="Couldn't load more results" onRetry={() => void fetchNextPage()} />
        )}
        {isFetchingNextPage && <div className="wh-cmd-empty">Loading more…</div>}
        <div ref={sentinelRef} aria-hidden="true" />
      </>
    );
  }

  return (
    <div className="wh-chat-search-results" ref={listRef} role="region" aria-label="Search results">
      {body}
    </div>
  );
};

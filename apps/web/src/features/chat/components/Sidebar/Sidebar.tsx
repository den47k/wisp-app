import { useEffect, useRef } from "react";
import { Avatar, Icon } from "@chat/ui";
import type { Conversation } from "@chat/domain";
import { useAuthStore } from "@/stores/auth";
import { ConversationListItem } from "./ConversationListItem";
import { SidebarSkeleton } from "./SidebarSkeleton";

interface SidebarProps {
  conversations: Conversation[];
  activeId: string | null;
  onSelect: (c: Conversation) => void;
  query: string;
  onOpenCommand: () => void;
  onOpenSettings: () => void;
  isLoading?: boolean;
  hasMore?: boolean;
  isLoadingMore?: boolean;
  onLoadMore?: () => void;
}

const matches = (c: Conversation, q: string) => {
  if (!q) return true;
  const ql = q.toLowerCase();
  const title = (c.title ?? "").toLowerCase();
  const last = (c.lastMessage?.content ?? "").toLowerCase();
  return title.includes(ql) || last.includes(ql);
};

export const Sidebar = ({
  conversations,
  activeId,
  onSelect,
  query,
  onOpenCommand,
  onOpenSettings,
  isLoading,
  hasMore,
  isLoadingMore,
  onLoadMore,
}: SidebarProps) => {
  const user = useAuthStore((s) => s.user);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const bottomSentinelRef = useRef<HTMLDivElement | null>(null);
  const onLoadMoreRef = useRef(onLoadMore);
  const filtered = conversations.filter((c) => matches(c, query));
  const showEmpty = !isLoading && filtered.length === 0;

  useEffect(() => {
    onLoadMoreRef.current = onLoadMore;
  });

  useEffect(() => {
    const root = scrollRef.current;
    const sentinel = bottomSentinelRef.current;
    if (!root || !sentinel || !hasMore || isLoadingMore) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) onLoadMoreRef.current?.();
      },
      { root, rootMargin: "0px 0px 200px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, isLoadingMore, conversations.length, isLoading, showEmpty]);

  return (
    <aside className="wh-sidebar">
      <div className="wh-sb-top">
        <div className="wh-sb-brand">
          <span>Wisp</span>
        </div>
      </div>

      {isLoading ? (
        <SidebarSkeleton.Search />
      ) : (
        <button type="button" className="wh-search" onClick={onOpenCommand}>
          <Icon name="search" size={14} />
          <span>Search</span>
          <kbd>⌘K</kbd>
        </button>
      )}

      {isLoading ? (
        <SidebarSkeleton.ConvoList />
      ) : showEmpty ? (
        <div className="wh-sb-scroll">
          <div className="wh-sb-empty-state">
            <button type="button" className="wh-sb-empty-cta" onClick={onOpenCommand}>
              <Icon name="plus" size={14} />
              <span>Start first chat</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="wh-sb-scroll" ref={scrollRef}>
          <div className="wh-sb-section">Recent</div>
          {filtered.map((c) => (
            <ConversationListItem
              key={c.id}
              conversation={c}
              active={c.id === activeId}
              onSelect={() => onSelect(c)}
            />
          ))}
          {isLoadingMore && <SidebarSkeleton.MoreRows />}
          <div ref={bottomSentinelRef} aria-hidden="true" />
        </div>
      )}

      {isLoading ? (
        <SidebarSkeleton.Me />
      ) : (
        <button type="button" className="wh-me" onClick={onOpenSettings}>
          <Avatar name={user?.name ?? "You"} src={user?.avatar?.small} seed={user?.id} size={32} online />
          <div className="wh-me-body">
            <div className="wh-me-name">{user?.name ?? "You"}</div>
            <div className="wh-me-status">@{user?.tag ?? "guest"}</div>
          </div>
          <span className="wh-icon-btn" aria-hidden="true">
            <Icon name="settings" size={16} />
          </span>
        </button>
      )}
    </aside>
  );
};

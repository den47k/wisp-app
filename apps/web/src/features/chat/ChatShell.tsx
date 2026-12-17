import { useEffect, useState } from "react";
import { Outlet, useLocation, useNavigate, useParams } from "react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/stores/auth";
import { useThemeStore } from "@/stores/theme";
import { useConnectionStore } from "@/stores/connection";
import { useConversationsStore, selectAll, selectByIdentifier } from "@/stores/conversations";
import { api } from "@/lib/api";
import { getRealtimeClient } from "@/lib/realtime";
import { clearSession } from "@/lib/session";
import { userChannel } from "@chat/domain";
import type { Conversation, User } from "@chat/domain";
import { ConfirmDialog } from "@chat/ui";
import { Aurora } from "./components/Aurora";
import { Sidebar } from "./components/Sidebar/Sidebar";
import { CommandPalette } from "./components/CommandPalette/CommandPalette";
import { useCommandPalette } from "./hooks/useCommandPalette";
import { SettingsPanel, type SettingsTab } from "./components/Settings/SettingsPanel";
import type { LinkResult } from "@/features/auth/utils/oauth";
import { useConversationsQuery } from "./hooks/useConversationsQuery";
import { useCurrentUserQuery } from "./hooks/useCurrentUserQuery";
import { handleRealtimeEvent } from "./realtime/dispatcher";
import { registerLiveHandlers } from "./realtime/live";
import { refetchFailedQueries } from "./utils/refetchFailed";

export const ChatShell = () => {
  const user = useAuthStore((s) => s.user);
  const setEphemeral = useConversationsStore((s) => s.setEphemeral);
  const byTag = useConversationsStore((s) => s.byTag);
  const byId = useConversationsStore((s) => s.byId);
  const { toggle: toggleTheme } = useThemeStore();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { identifier } = useParams<{ identifier: string }>();

  const conversations = useConversationsStore(selectAll);
  const active = useConversationsStore(selectByIdentifier(identifier));
  const conversationsQuery = useConversationsQuery();
  useCurrentUserQuery();

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab | undefined>(undefined);
  const [linkResult, setLinkResult] = useState<LinkResult | null>(null);
  const location = useLocation();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const { open: cmdOpen, setOpen: setCmdOpen } = useCommandPalette();

  useEffect(() => {
    const state = location.state as { settings?: SettingsTab; linkResult?: LinkResult } | null;
    if (!state?.settings) return;
    setSettingsTab(state.settings);
    setLinkResult(state.linkResult ?? null);
    setSettingsOpen(true);
    navigate(location.pathname, { replace: true, state: null });
  }, [location.state, location.pathname, navigate]);

  const closeSettings = () => {
    setSettingsOpen(false);
    setSettingsTab(undefined);
    setLinkResult(null);
  };

  const logout = useMutation({
    mutationFn: () => api.auth.logout(),
    meta: { inlineError: true },
    onSettled: clearSession,
  });

  const createPrivate = useMutation({
    mutationFn: (userId: string) => api.conversations.createPrivate(userId, false),
    meta: { errorTitle: "Couldn't start the chat" },
    onSuccess: (conversation) => {
      const existing = byId[conversation.id];
      if (existing) {
        const seg = existing.userTag ?? existing.id;
        navigate(`/${encodeURIComponent(seg)}`);
        return;
      }
      setEphemeral(conversation);
      const seg = conversation.userTag ?? conversation.id;
      navigate(`/${encodeURIComponent(seg)}`);
    },
  });

  const userId = user?.id;

  useEffect(() => {
    const { setOnline } = useConnectionStore.getState();
    const onOnline = () => {
      setOnline(true);
      void refetchFailedQueries();
    };
    const onOffline = () => setOnline(false);
    const recheck = setInterval(() => {
      if (!useConnectionStore.getState().online && navigator.onLine) onOnline();
    }, 3000);
    setOnline(navigator.onLine);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      clearInterval(recheck);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    if (!userId) return;
    const rt = getRealtimeClient();
    const offLive = registerLiveHandlers(rt, userId);
    const { setRealtime, setOnline } = useConnectionStore.getState();
    const offState = rt.onStateChange((state) => {
      setRealtime(state);
      if (state !== "connected") return;
      setOnline(true);
      void refetchFailedQueries();
    });
    rt.connect();
    setRealtime(rt.state());
    let subscribedBefore = false;
    const unsub = rt.subscribe(userChannel(userId), {
      subscribed: () => {
        if (subscribedBefore) {
          void queryClient.invalidateQueries({ queryKey: ["conversations"] });
          void queryClient.invalidateQueries({ queryKey: ["messages"] });
        }
        subscribedBefore = true;
      },
      onPublication: (data) =>
        handleRealtimeEvent(data, {
          currentUserId: userId,
          onOpenConversationRemoved: () => navigate("/", { replace: true }),
          onOpenConversation: (segment) => navigate(`/${encodeURIComponent(segment)}`),
        }),
    });
    return () => {
      offState();
      offLive();
      unsub();
    };
  }, [userId]);

  const loadMoreConversations = () => {
    if (conversationsQuery.hasNextPage && !conversationsQuery.isFetchingNextPage) {
      void conversationsQuery.fetchNextPage();
    }
  };

  const goToConversation = (c: Conversation) => {
    const seg = c.userTag ?? c.id;
    navigate(`/${encodeURIComponent(seg)}`);
  };

  const onSelectUser = (u: User) => {
    const existingConvoId = byTag[u.tag];
    if (existingConvoId) {
      navigate(`/${encodeURIComponent(u.tag)}`);
      return;
    }
    createPrivate.mutate(u.id);
  };

  const handleAction = (id: string) => {
    if (id === "theme") toggleTheme();
    if (id === "settings") setSettingsOpen(true);
    if (id === "signout") setConfirmLogout(true);
  };

  const doLogout = () => {
    setConfirmLogout(false);
    logout.mutate();
  };

  return (
    <>
      <div className="wh-app">
        <Aurora />
        <Sidebar
          conversations={conversations}
          activeId={active?.id ?? null}
          onSelect={goToConversation}
          query=""
          isLoading={conversationsQuery.isPending}
          hasMore={conversationsQuery.hasNextPage}
          isLoadingMore={conversationsQuery.isFetchingNextPage}
          onLoadMore={loadMoreConversations}
          loadError={
            conversationsQuery.isError && !conversationsQuery.isFetchNextPageError
              ? conversationsQuery.error
              : null
          }
          loadMoreError={conversationsQuery.isFetchNextPageError}
          onRetry={() => void conversationsQuery.refetch()}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenCommand={() => setCmdOpen(true)}
        />
        <Outlet />
      </div>

      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        conversations={conversations}
        onSelectConversation={goToConversation}
        onSelectUser={onSelectUser}
        onAction={handleAction}
      />

      <SettingsPanel
        open={settingsOpen}
        initialTab={settingsTab}
        linkResult={linkResult}
        onClose={closeSettings}
        onSignOut={() => setConfirmLogout(true)}
      />

      <ConfirmDialog
        open={confirmLogout}
        onClose={() => setConfirmLogout(false)}
        onConfirm={doLogout}
        title="Sign out?"
        description="You'll need to sign in again to access your conversations."
        confirmLabel="Sign out"
        pending={logout.isPending}
        pendingLabel="Signing out…"
      />
    </>
  );
};

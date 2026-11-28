import { useEffect, useState } from "react";
import { Outlet, useNavigate, useParams } from "react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/stores/auth";
import { useThemeStore } from "@/stores/theme";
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
import { useCommandPalette } from "./components/CommandPalette/useCommandPalette";
import { SettingsPanel } from "./components/Settings/SettingsPanel";
import { useConversationsQuery } from "./hooks/useConversationsQuery";
import { useCurrentUserQuery } from "./hooks/useCurrentUserQuery";
import { handleRealtimeEvent } from "./realtime/dispatcher";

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
  const [confirmLogout, setConfirmLogout] = useState(false);
  const { open: cmdOpen, setOpen: setCmdOpen } = useCommandPalette();

  const logout = useMutation({
    mutationFn: () => api.auth.logout(),
    onSettled: clearSession,
  });

  const createPrivate = useMutation({
    mutationFn: (userId: string) => api.conversations.createPrivate(userId, false),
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
    if (!userId) return;
    const rt = getRealtimeClient();
    rt.connect();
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
        onClose={() => setSettingsOpen(false)}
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

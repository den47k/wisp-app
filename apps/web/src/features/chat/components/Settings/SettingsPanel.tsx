import { useEffect, useState } from "react";
import { Icon, Toggle } from "@chat/ui";
import { useThemeStore } from "@/stores/theme";
import { SecurityTab } from "./SecurityTab";
import { ProfileTab } from "./ProfileTab";
import { NotificationsTab } from "./NotificationsTab";
import type { LinkResult } from "@/features/auth/utils/oauth";
import { SignInTab } from "./SignInTab";

export type SettingsTab = "profile" | "appearance" | "notifications" | "privacy" | "security" | "signin";

type Tab = SettingsTab;

interface SettingsPanelProps {
  open: boolean;
  initialTab?: SettingsTab;
  linkResult?: LinkResult | null;
  onClose: () => void;
  onSignOut: () => void;
}

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: "profile", label: "Profile", icon: <Icon name="user" size={14} /> },
  { id: "appearance", label: "Appearance", icon: <Icon name="sparkle" size={14} /> },
  { id: "notifications", label: "Notifications", icon: <Icon name="bell" size={14} /> },
  { id: "privacy", label: "Privacy", icon: <Icon name="eye" size={14} /> },
  { id: "security", label: "Two-factor", icon: <Icon name="shield" size={14} /> },
  { id: "signin", label: "Sign-in", icon: <Icon name="key" size={14} /> },
];

export const SettingsPanel = ({
  open,
  initialTab,
  linkResult,
  onClose,
  onSignOut,
}: SettingsPanelProps) => {
  const [tab, setTab] = useState<Tab>("profile");
  const { theme, setTheme } = useThemeStore();

  useEffect(() => {
    if (open && initialTab) setTab(initialTab);
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="wh-settings-overlay" onClick={onClose}>
      <div className="wh-settings" onClick={(e) => e.stopPropagation()}>
        <aside className="wh-settings-nav">
          <div className="wh-settings-ttl">Settings</div>
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`wh-settings-tab${tab === t.id ? " is-on" : ""}`}
              onClick={() => setTab(t.id)}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
          <div className="wh-settings-foot">
            <button
              type="button"
              className="wh-settings-tab wh-settings-tab--danger"
              onClick={onSignOut}
            >
              <Icon name="logout" size={14} />
              <span>Sign out</span>
            </button>
            <button type="button" className="wh-settings-tab wh-settings-close" onClick={onClose}>
              <Icon name="x" size={14} />
              <span>Close</span>
            </button>
          </div>
        </aside>

        <div className="wh-settings-body">
          {tab === "profile" && <ProfileTab />}

          {tab === "appearance" && (
            <div>
              <h3 className="wh-settings-h">Appearance</h3>
              <div className="wh-settings-row">
                <div>
                  <div className="wh-settings-lbl">Theme</div>
                  <div className="wh-settings-desc">Choose how Wisp looks to you.</div>
                </div>
                <div className="wh-theme-switch">
                  <button
                    type="button"
                    className={theme === "light" ? "is-on" : ""}
                    onClick={() => setTheme("light")}
                  >
                    <Icon name="sun" size={14} /> Light
                  </button>
                  <button
                    type="button"
                    className={theme === "dark" ? "is-on" : ""}
                    onClick={() => setTheme("dark")}
                  >
                    <Icon name="moon" size={14} /> Dark
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === "notifications" && <NotificationsTab />}

          {tab === "privacy" && (
            <div>
              <h3 className="wh-settings-h">Privacy</h3>
              <div className="wh-settings-row">
                <div>
                  <div className="wh-settings-lbl">Read receipts</div>
                  <div className="wh-settings-desc">Let friends know when you've read.</div>
                </div>
                <Toggle on={true} onChange={() => {}} />
              </div>
              <div className="wh-settings-row">
                <div>
                  <div className="wh-settings-lbl">Who can message me</div>
                  <div className="wh-settings-desc">Anyone you've accepted.</div>
                </div>
                <span className="wh-settings-val">Contacts only</span>
              </div>
            </div>
          )}

          {tab === "security" && <SecurityTab />}

          {tab === "signin" && <SignInTab linkResult={linkResult ?? null} />}
        </div>
      </div>
    </div>
  );
};

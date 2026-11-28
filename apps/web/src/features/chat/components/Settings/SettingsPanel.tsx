import { useEffect, useState } from "react";
import { Icon, Toggle } from "@chat/ui";
import { useThemeStore } from "@/stores/theme";
import { SecurityTab } from "./SecurityTab";
import { ProfileTab } from "./ProfileTab";
import { SessionsTab } from "./SessionsTab";

type Tab = "profile" | "appearance" | "notifications" | "privacy" | "security" | "sessions";

interface SettingsPanelProps {
  open: boolean;
  onClose: () => void;
  onSignOut: () => void;
}

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: "profile", label: "Profile", icon: <Icon name="user" size={14} /> },
  { id: "appearance", label: "Appearance", icon: <Icon name="sparkle" size={14} /> },
  { id: "notifications", label: "Notifications", icon: <Icon name="bell" size={14} /> },
  { id: "privacy", label: "Privacy", icon: <Icon name="eye" size={14} /> },
  { id: "security", label: "Security", icon: <Icon name="lock" size={14} /> },
  { id: "sessions", label: "Sessions", icon: <Icon name="key" size={14} /> },
];

export const SettingsPanel = ({ open, onClose, onSignOut }: SettingsPanelProps) => {
  const [tab, setTab] = useState<Tab>("profile");
  const { theme, setTheme } = useThemeStore();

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

          {tab === "notifications" && (
            <div>
              <h3 className="wh-settings-h">Notifications</h3>
              <div className="wh-settings-row">
                <div>
                  <div className="wh-settings-lbl">Sound</div>
                  <div className="wh-settings-desc">Play a soft chime for new messages.</div>
                </div>
                <Toggle on={true} onChange={() => {}} />
              </div>
              <div className="wh-settings-row">
                <div>
                  <div className="wh-settings-lbl">Desktop alerts</div>
                  <div className="wh-settings-desc">
                    Show banners when the app is in the background.
                  </div>
                </div>
                <Toggle on={true} onChange={() => {}} />
              </div>
              <div className="wh-settings-row">
                <div>
                  <div className="wh-settings-lbl">Quiet hours</div>
                  <div className="wh-settings-desc">10:00 PM — 8:00 AM</div>
                </div>
                <Toggle on={false} onChange={() => {}} />
              </div>
            </div>
          )}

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

          {tab === "sessions" && <SessionsTab />}
        </div>
      </div>
    </div>
  );
};

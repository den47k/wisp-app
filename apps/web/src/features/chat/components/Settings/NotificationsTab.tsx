import { useState } from "react";
import { Toggle } from "@chat/ui";
import { useNotificationsStore } from "@/stores/notifications";
import { desktopAlertsSupported, playChime } from "../../utils/notify";

export const NotificationsTab = () => {
  const { sound, desktop, setSound, setDesktop } = useNotificationsStore();
  const supported = desktopAlertsSupported();
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">(
    supported ? Notification.permission : "unsupported",
  );

  const blocked = permission === "denied" || permission === "unsupported";
  const desktopOn = desktop && permission === "granted";

  const toggleDesktop = async (on: boolean) => {
    if (!on) {
      setDesktop(false);
      return;
    }
    if (!supported) return;
    const result =
      Notification.permission === "default"
        ? await Notification.requestPermission()
        : Notification.permission;
    setPermission(result);
    setDesktop(result === "granted");
  };

  return (
    <div>
      <h3 className="wh-settings-h">Notifications</h3>
      <div className="wh-settings-row">
        <div>
          <div className="wh-settings-lbl">Sound</div>
          <div className="wh-settings-desc">Play a soft chime for new messages.</div>
        </div>
        <Toggle
          on={sound}
          onChange={(on) => {
            setSound(on);
            if (on) playChime();
          }}
          label="Sound"
        />
      </div>
      <div className="wh-settings-row">
        <div>
          <div className="wh-settings-lbl">Desktop alerts</div>
          <div className="wh-settings-desc">
            {permission === "unsupported"
              ? "Your browser doesn't support desktop notifications."
              : permission === "denied"
                ? "Notifications are blocked for this site. Allow them in your browser settings."
                : "Show a banner for new messages in conversations you're not looking at."}
          </div>
        </div>
        <Toggle
          on={desktopOn}
          onChange={(on) => void toggleDesktop(on)}
          label="Desktop alerts"
          disabled={blocked}
        />
      </div>
    </div>
  );
};

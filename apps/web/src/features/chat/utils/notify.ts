import type { Message } from "@chat/domain";
import { useNotificationsStore } from "@/stores/notifications";
import { attachmentLabel } from "./attachments";

let audioContext: AudioContext | null = null;

const UNLOCK_EVENTS = ["pointerdown", "keydown"] as const;

const unlockAudio = () => {
  audioContext ??= new AudioContext();
  void audioContext.resume().then(() => {
    if (audioContext?.state !== "running") return;
    for (const event of UNLOCK_EVENTS) document.removeEventListener(event, unlockAudio);
  });
};

if (typeof document !== "undefined") {
  for (const event of UNLOCK_EVENTS) document.addEventListener(event, unlockAudio);
}

const chime = (ctx: AudioContext) => {
  const now = ctx.currentTime;
  [880, 1320].forEach((frequency, i) => {
    const start = now + i * 0.12;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.12, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.4);
  });
};

export const playChime = () => {
  const ctx = audioContext;
  if (!ctx) return;
  if (ctx.state === "running") {
    chime(ctx);
    return;
  }
  void ctx.resume().then(() => {
    if (ctx.state === "running") chime(ctx);
  });
};

export const desktopAlertsSupported = () => typeof Notification !== "undefined";

const previewOf = (msg: Message): string => {
  if (msg.content) return msg.content;
  if (msg.attachment) {
    return attachmentLabel(msg.attachment.data.type, msg.attachment.data.original_name);
  }
  return "New message";
};

export const notifyIncomingMessage = (msg: Message, onOpen: () => void) => {
  const { sound, desktop } = useNotificationsStore.getState();

  if (sound) playChime();

  if (!desktop || !desktopAlertsSupported() || Notification.permission !== "granted") return;

  const notification = new Notification(msg.sender.name, {
    body: previewOf(msg),
    icon: msg.sender.avatar?.small,
    tag: msg.conversationId,
  });
  notification.onclick = () => {
    window.focus();
    onOpen();
    notification.close();
  };
};

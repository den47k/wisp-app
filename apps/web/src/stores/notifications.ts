import { create } from "zustand";
import { storage } from "@/lib/storage";

const SOUND_KEY = "wisp.notifications.sound";
const DESKTOP_KEY = "wisp.notifications.desktop";

const readFlag = (key: string, fallback: boolean): boolean => {
  const raw = storage.get(key);
  return raw === "1" ? true : raw === "0" ? false : fallback;
};

interface NotificationsState {
  sound: boolean;
  desktop: boolean;
  setSound: (on: boolean) => void;
  setDesktop: (on: boolean) => void;
}

export const useNotificationsStore = create<NotificationsState>((set) => ({
  sound: readFlag(SOUND_KEY, true),
  desktop: readFlag(DESKTOP_KEY, false),
  setSound: (on) => {
    void storage.set(SOUND_KEY, on ? "1" : "0");
    set({ sound: on });
  },
  setDesktop: (on) => {
    void storage.set(DESKTOP_KEY, on ? "1" : "0");
    set({ desktop: on });
  },
}));

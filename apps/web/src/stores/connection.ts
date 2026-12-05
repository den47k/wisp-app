import { create } from "zustand";
import type { RealtimeState } from "@chat/realtime";

interface ConnectionState {
  online: boolean;
  realtime: RealtimeState;
  setOnline: (online: boolean) => void;
  setRealtime: (state: RealtimeState) => void;
}

export const useConnectionStore = create<ConnectionState>((set) => ({
  online: typeof navigator === "undefined" ? true : navigator.onLine,
  realtime: "connecting",
  setOnline: (online) => set({ online }),
  setRealtime: (realtime) => set({ realtime }),
}));

import { create } from "zustand";
import type { ToastItem } from "@chat/ui";

const MAX_TOASTS = 4;

interface ToastsState {
  toasts: ToastItem[];
  push: (toast: Omit<ToastItem, "id">) => string | null;
  dismiss: (id: string) => void;
}

export const useToastsStore = create<ToastsState>((set, get) => ({
  toasts: [],
  push: (toast) => {
    const duplicate = get().toasts.some(
      (t) => t.message === toast.message && t.description === toast.description,
    );
    if (duplicate) return null;
    const id = crypto.randomUUID();
    set((s) => ({ toasts: [...s.toasts, { ...toast, id }].slice(-MAX_TOASTS) }));
    return id;
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export const pushToast = (toast: Omit<ToastItem, "id">) => useToastsStore.getState().push(toast);

export const dismissToast = (id: string) => useToastsStore.getState().dismiss(id);

export const toastError = (
  message: string,
  description?: string,
  action?: ToastItem["action"],
) => pushToast({ message, description, tone: "error", action });

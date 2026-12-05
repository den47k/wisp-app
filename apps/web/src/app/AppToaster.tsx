import { ToastViewport } from "@chat/ui";
import { useToastsStore } from "@/stores/toasts";

export const AppToaster = () => {
  const toasts = useToastsStore((s) => s.toasts);
  const dismiss = useToastsStore((s) => s.dismiss);
  return <ToastViewport toasts={toasts} onDismiss={dismiss} />;
};

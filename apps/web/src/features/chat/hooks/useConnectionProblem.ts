import { useEffect, useState } from "react";
import { useConnectionStore } from "@/stores/connection";

const SHOW_DELAY_MS = 2000;

export const useConnectionProblem = () => {
  const online = useConnectionStore((s) => s.online);
  const connected = useConnectionStore((s) => s.realtime === "connected");
  const problem = !online || !connected;
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!problem) {
      setVisible(false);
      return;
    }
    const timer = setTimeout(() => setVisible(true), SHOW_DELAY_MS);
    return () => clearTimeout(timer);
  }, [problem]);

  return { visible, online };
};

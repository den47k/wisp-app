import { useEffect, useRef, useState } from "react";

export interface Cooldown {
  until: number;
  total: number;
}

const TICK_MS = 250;

export const useCooldown = (cooldown: Cooldown | null, onEnd: () => void) => {
  const [now, setNow] = useState(() => Date.now());
  const onEndRef = useRef(onEnd);

  useEffect(() => {
    onEndRef.current = onEnd;
  });

  useEffect(() => {
    if (!cooldown) return;
    setNow(Date.now());
    const timer = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= cooldown.until) {
        clearInterval(timer);
        onEndRef.current();
      }
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [cooldown]);

  if (!cooldown) return null;
  const left = Math.max(0, cooldown.until - now);
  return { remain: Math.ceil(left / 1000), progress: left / cooldown.total };
};

import { useState } from "react";
import { isRateLimited, rateLimitMessage } from "@/lib/errors";
import { useCooldown, type Cooldown } from "./useCooldown";

export const useRateLimit = (onEnd?: () => void) => {
  const [limit, setLimit] = useState<Cooldown | null>(null);
  const cooldown = useCooldown(limit, () => {
    setLimit(null);
    onEnd?.();
  });

  const capture = (e: unknown): boolean => {
    if (!isRateLimited(e) || !e.retryAfter) return false;
    setLimit({ until: Date.now() + e.retryAfter * 1000, total: e.retryAfter * 1000 });
    return true;
  };

  return {
    capture,
    active: cooldown !== null,
    message: cooldown ? rateLimitMessage(cooldown.remain) : null,
  };
};

import { useCallback, useEffect, useRef } from "react";
import { liveChannel } from "@chat/domain";
import { getRealtimeClient } from "@/lib/realtime";

const SEND_INTERVAL_MS = 3000;

const publish = (channel: string, typing: boolean) => {
  void getRealtimeClient()
    .publish(channel, { typing })
    .catch(() => {});
};

export const useTypingSender = (conversationId: string | null) => {
  const lastSentRef = useRef(0);
  const sendingRef = useRef(false);
  const channel = conversationId ? liveChannel(conversationId) : null;
  const channelRef = useRef(channel);
  channelRef.current = channel;

  const stop = useCallback(() => {
    const target = channelRef.current;
    if (!sendingRef.current || !target) return;
    sendingRef.current = false;
    lastSentRef.current = 0;
    publish(target, false);
  }, []);

  const onDraftChange = useCallback(
    (text: string) => {
      const target = channelRef.current;
      if (!target) return;
      if (text.trim() === "") {
        stop();
        return;
      }
      const now = Date.now();
      if (now - lastSentRef.current < SEND_INTERVAL_MS) return;
      lastSentRef.current = now;
      sendingRef.current = true;
      publish(target, true);
    },
    [stop],
  );

  useEffect(() => {
    if (!channel) return;
    return () => {
      if (sendingRef.current) publish(channel, false);
      sendingRef.current = false;
      lastSentRef.current = 0;
    };
  }, [channel]);

  return { onDraftChange, stop };
};

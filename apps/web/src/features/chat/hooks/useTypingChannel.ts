import { useCallback, useEffect, useRef, useState } from "react";
import { TypingPayloadSchema, typingChannel } from "@chat/domain";
import { getRealtimeClient } from "@/lib/realtime";
import { selectMessages, useMessagesStore } from "@/stores/messages";

const SEND_INTERVAL_MS = 3000;
const SHOW_FOR_MS = 6000;

export const useTypingChannel = (
  conversationId: string | null,
  currentUserId: string | undefined,
) => {
  const [typing, setTyping] = useState(false);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSentRef = useRef(0);
  const sendingRef = useRef(false);
  const channel = conversationId ? typingChannel(conversationId) : null;
  const channelRef = useRef(channel);
  channelRef.current = channel;

  const lastMessage = useMessagesStore((s) => {
    const list = selectMessages(conversationId)(s);
    return list[list.length - 1];
  });

  const hide = useCallback(() => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = null;
    setTyping(false);
  }, []);

  const publish = useCallback((target: string, value: boolean) => {
    void getRealtimeClient()
      .publish(target, { typing: value })
      .catch(() => {});
  }, []);

  const stop = useCallback(() => {
    const target = channelRef.current;
    if (!sendingRef.current || !target) return;
    sendingRef.current = false;
    lastSentRef.current = 0;
    publish(target, false);
  }, [publish]);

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
    [publish, stop],
  );

  useEffect(() => {
    if (!channel) return;
    const unsubscribe = getRealtimeClient().subscribe(channel, {
      onPublication: (data, publisher) => {
        if (!publisher || publisher === currentUserId) return;
        const parsed = TypingPayloadSchema.safeParse(data);
        if (!parsed.success) return;
        if (!parsed.data.typing) {
          hide();
          return;
        }
        setTyping(true);
        if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
        hideTimerRef.current = setTimeout(hide, SHOW_FOR_MS);
      },
    });
    return () => {
      const pending = sendingRef.current
        ? getRealtimeClient().publish(channel, { typing: false }).catch(() => {})
        : Promise.resolve();
      sendingRef.current = false;
      lastSentRef.current = 0;
      void pending.finally(unsubscribe);
      hide();
    };
  }, [channel, currentUserId, hide, publish]);

  useEffect(() => {
    if (lastMessage && lastMessage.sender.id !== currentUserId) hide();
  }, [lastMessage?.id, currentUserId, hide]);

  return { typing, onDraftChange, stop };
};

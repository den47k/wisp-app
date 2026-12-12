import { Centrifuge, type SubscriptionEvents } from "centrifuge";

export interface RealtimeClientOptions {
  wsUrl: string;
  getConnectionToken: () => Promise<string>;
  getSubscriptionToken: (channel: string) => Promise<string>;
}

export type RealtimeState = "connecting" | "connected" | "disconnected";

export interface RealtimeClient {
  connect: () => void;
  state: () => RealtimeState;
  onStateChange: (cb: (state: RealtimeState) => void) => () => void;
  disconnect: () => void;
  subscribe: <T = unknown>(
    channel: string,
    handlers: { onPublication?: (data: T, publisher?: string) => void } & Partial<SubscriptionEvents>,
  ) => () => void;
  publish: (channel: string, data: unknown) => Promise<void>;
  raw: Centrifuge;
}

export const createRealtimeClient = ({
  wsUrl,
  getConnectionToken,
  getSubscriptionToken,
}: RealtimeClientOptions): RealtimeClient => {
  const centrifuge = new Centrifuge(wsUrl, {
    getToken: async () => getConnectionToken(),
  });

  return {
    connect: () => centrifuge.connect(),
    disconnect: () => centrifuge.disconnect(),
    state: () => centrifuge.state as RealtimeState,
    onStateChange(cb) {
      const onConnecting = () => cb("connecting");
      const onConnected = () => cb("connected");
      const onDisconnected = () => cb("disconnected");
      centrifuge.on("connecting", onConnecting);
      centrifuge.on("connected", onConnected);
      centrifuge.on("disconnected", onDisconnected);
      return () => {
        centrifuge.removeListener("connecting", onConnecting);
        centrifuge.removeListener("connected", onConnected);
        centrifuge.removeListener("disconnected", onDisconnected);
      };
    },
    subscribe(channel, handlers) {
      const sub =
        centrifuge.getSubscription(channel) ??
        centrifuge.newSubscription(channel, {
          getToken: async () => getSubscriptionToken(channel),
        });

      const { onPublication, ...rest } = handlers;
      if (onPublication) {
        sub.on("publication", (ctx) => onPublication(ctx.data as never, ctx.info?.user));
      }
      for (const [event, handler] of Object.entries(rest)) {
        if (handler) sub.on(event as keyof SubscriptionEvents, handler as never);
      }
      sub.subscribe();

      return () => {
        sub.unsubscribe();
        sub.removeAllListeners();
        centrifuge.removeSubscription(sub);
      };
    },
    async publish(channel, data) {
      await centrifuge.getSubscription(channel)?.publish(data);
    },
    raw: centrifuge,
  };
};

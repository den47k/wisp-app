import {
  Centrifuge,
  type ServerJoinContext,
  type ServerLeaveContext,
  type ServerPublicationContext,
  type ServerSubscribedContext,
  type ServerUnsubscribedContext,
  type SubscriptionEvents,
} from "centrifuge";

export interface RealtimeClientOptions {
  wsUrl: string;
  getConnectionToken: () => Promise<string>;
  getSubscriptionToken: (channel: string) => Promise<string>;
}

export type RealtimeState = "connecting" | "connected" | "disconnected";

export interface ServerChannelEvent {
  channel: string;
  user?: string;
  client?: string;
  data?: unknown;
}

export interface ServerEventHandlers {
  subscribed?: (e: ServerChannelEvent) => void;
  unsubscribed?: (e: ServerChannelEvent) => void;
  publication?: (e: ServerChannelEvent) => void;
  join?: (e: ServerChannelEvent) => void;
  leave?: (e: ServerChannelEvent) => void;
}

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
  presence: (channel: string) => Promise<Record<string, string>>;
  onServerEvents: (handlers: ServerEventHandlers) => () => void;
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
  centrifuge.on("connecting", () => centrifuge.setToken(""));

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
      await centrifuge.publish(channel, data);
    },
    async presence(channel) {
      const { clients } = await centrifuge.presence(channel);
      const byClient: Record<string, string> = {};
      for (const [clientId, info] of Object.entries(clients)) byClient[clientId] = info.user;
      return byClient;
    },
    onServerEvents(handlers) {
      const withInfo = (ctx: ServerPublicationContext | ServerJoinContext | ServerLeaveContext) => ({
        channel: ctx.channel,
        user: ctx.info?.user,
        client: ctx.info?.client,
        data: "data" in ctx ? ctx.data : undefined,
      });
      const onSubscribed = (ctx: ServerSubscribedContext) => handlers.subscribed?.({ channel: ctx.channel });
      const onUnsubscribed = (ctx: ServerUnsubscribedContext) =>
        handlers.unsubscribed?.({ channel: ctx.channel });
      const onPublication = (ctx: ServerPublicationContext) => handlers.publication?.(withInfo(ctx));
      const onJoin = (ctx: ServerJoinContext) => handlers.join?.(withInfo(ctx));
      const onLeave = (ctx: ServerLeaveContext) => handlers.leave?.(withInfo(ctx));
      centrifuge.on("subscribed", onSubscribed);
      centrifuge.on("unsubscribed", onUnsubscribed);
      centrifuge.on("publication", onPublication);
      centrifuge.on("join", onJoin);
      centrifuge.on("leave", onLeave);
      return () => {
        centrifuge.removeListener("subscribed", onSubscribed);
        centrifuge.removeListener("unsubscribed", onUnsubscribed);
        centrifuge.removeListener("publication", onPublication);
        centrifuge.removeListener("join", onJoin);
        centrifuge.removeListener("leave", onLeave);
      };
    },
    raw: centrifuge,
  };
};

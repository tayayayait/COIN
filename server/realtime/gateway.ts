import WebSocket, { WebSocketServer } from 'ws';
import { HEARTBEAT_INTERVAL_MS } from '../config';
import { RealtimeBus } from './bus';
import { WsEvent } from '../../domain/events';
import { CandleInterval } from '../../domain/types';
import {
  ChannelName,
  ChannelRequest,
  ClientMessage,
  matchChannel,
  ServerMessage,
} from './protocol';
import { incMetric } from '../observability/metrics';

const DEFAULT_PORT = 4010;
const RATE_LIMIT_WINDOW_MS = 5_000;
const RATE_LIMIT_MAX = 100;
const MAX_SUBSCRIPTIONS = 50;

interface ClientContext {
  socketId: string;
  subscriptions: ChannelRequest[];
  lastPong: number;
  rate: {
    windowStart: number;
    count: number;
  };
}

const now = () => Date.now();

const safeSend = (ws: WebSocket, msg: ServerMessage) => {
  if (ws.readyState !== ws.OPEN) return;
  ws.send(JSON.stringify(msg));
  incMetric('wsMessagesOut');
};

const getChannelName = (event: WsEvent): ChannelName | null => {
  if (event.type.startsWith('ticker.')) return 'ticker';
  if (event.type.startsWith('orderbook.')) return 'orderbook';
  if (event.type.startsWith('trade.')) return 'trade';
  if (event.type.startsWith('candle.')) return 'candle';
  if (event.type.startsWith('position.')) return 'position';
  if (event.type.startsWith('ranking.')) return 'ranking';
  if (event.type.startsWith('balance.')) return 'balance';
  if (event.type.startsWith('reward.')) return 'reward';
  return null;
};

const getEventFilter = (event: WsEvent): { symbol?: string; interval?: CandleInterval; period?: 'DAILY' | 'WEEKLY' | 'MONTHLY' } => {
  switch (event.type) {
    case 'candle.update':
      return { symbol: event.payload.symbol, interval: event.payload.interval };
    case 'orderbook.update':
    case 'trade.update':
    case 'ticker.update':
    case 'position.update':
      return { symbol: event.payload.symbol };
    case 'ranking.update':
      return { period: event.payload.period };
    default:
      return {};
  }
};

const normalizeSubscription = (sub: ChannelRequest): ChannelRequest => ({
  ...sub,
  symbol: sub.symbol?.toUpperCase(),
});

const isRateLimited = (ctx: ClientContext) => {
  const ts = now();
  if (ts - ctx.rate.windowStart > RATE_LIMIT_WINDOW_MS) {
    ctx.rate.windowStart = ts;
    ctx.rate.count = 0;
  }
  ctx.rate.count += 1;
  return ctx.rate.count > RATE_LIMIT_MAX;
};

export function startGateway(bus: RealtimeBus, port = DEFAULT_PORT) {
  const wss = new WebSocketServer({ port });
  const clients = new Map<WebSocket, ClientContext>();
  const channelMap = new Map<ChannelName, Set<WebSocket>>();

  const trackChannel = (ws: WebSocket, sub: ChannelRequest) => {
    const set = channelMap.get(sub.name) ?? new Set<WebSocket>();
    set.add(ws);
    channelMap.set(sub.name, set);
  };

  const untrackChannel = (ws: WebSocket, sub: ChannelRequest) => {
    const set = channelMap.get(sub.name);
    if (!set) return;
    set.delete(ws);
    if (set.size === 0) channelMap.delete(sub.name);
  };

  const handleSubscribe = (ws: WebSocket, ctx: ClientContext, subs: ChannelRequest[]) => {
    const next = subs.map(normalizeSubscription);
    const uniqueNext = next.filter((sub) =>
      !ctx.subscriptions.some((existing) =>
        matchChannel(sub, {
          name: existing.name,
          symbol: existing.symbol,
          interval: existing.interval,
          period: existing.period,
        }),
      ),
    );
    const combined = ctx.subscriptions.length + uniqueNext.length;
    if (combined > MAX_SUBSCRIPTIONS) {
      safeSend(ws, { type: 'error', code: 'MAX_SUBSCRIPTIONS', message: 'Too many subscriptions', ts: now() });
      return;
    }
    for (const sub of uniqueNext) {
      ctx.subscriptions.push(sub);
      trackChannel(ws, sub);
    }
    safeSend(ws, { type: 'subscribed', channels: uniqueNext, ts: now() });
  };

  const handleUnsubscribe = (ws: WebSocket, ctx: ClientContext, subs: ChannelRequest[]) => {
    const next = subs.map(normalizeSubscription);
    ctx.subscriptions = ctx.subscriptions.filter((existing) => {
      const remove = next.some((sub) => matchChannel(sub, { name: existing.name, symbol: existing.symbol, interval: existing.interval, period: existing.period }));
      if (remove) untrackChannel(ws, existing);
      return !remove;
    });
    safeSend(ws, { type: 'unsubscribed', channels: next, ts: now() });
  };

  wss.on('connection', (ws) => {
    incMetric('wsConnectionsTotal');
    incMetric('wsConnectionsActive');
    const ctx: ClientContext = {
      socketId: `${now()}-${Math.random().toString(36).slice(2, 8)}`,
      subscriptions: [],
      lastPong: now(),
      rate: { windowStart: now(), count: 0 },
    };
    clients.set(ws, ctx);

    ws.on('message', (raw) => {
      incMetric('wsMessagesIn');
      if (isRateLimited(ctx)) {
        safeSend(ws, { type: 'error', code: 'RATE_LIMIT', message: 'Too many requests', ts: now() });
        return;
      }
      let msg: ClientMessage;
      try {
        msg = JSON.parse(raw.toString()) as ClientMessage;
      } catch {
        safeSend(ws, { type: 'error', code: 'BAD_JSON', message: 'Invalid JSON', ts: now() });
        return;
      }

      if (msg.type === 'subscribe') {
        handleSubscribe(ws, ctx, msg.channels);
      } else if (msg.type === 'unsubscribe') {
        handleUnsubscribe(ws, ctx, msg.channels);
      } else if (msg.type === 'ping') {
        safeSend(ws, { type: 'pong', ts: now() });
      } else {
        safeSend(ws, { type: 'error', code: 'UNKNOWN_TYPE', message: 'Unknown message type', ts: now() });
      }
    });

    ws.on('pong', () => {
      const current = clients.get(ws);
      if (current) current.lastPong = now();
    });

    ws.on('error', () => {
      incMetric('wsErrors');
    });

    ws.on('close', () => {
      const current = clients.get(ws);
      if (!current) return;
      for (const sub of current.subscriptions) {
        untrackChannel(ws, sub);
      }
      clients.delete(ws);
      incMetric('wsConnectionsActive', -1);
    });
  });

  const heartbeat = setInterval(() => {
    const ts = now();
    for (const [ws, ctx] of clients.entries()) {
      if (ts - ctx.lastPong > HEARTBEAT_INTERVAL_MS * 2) {
        ws.terminate();
        continue;
      }
      ws.ping();
    }
  }, HEARTBEAT_INTERVAL_MS);

  bus.onAny((event) => {
    if (event.type === 'system.log') return;
    const channel = getChannelName(event as WsEvent);
    if (!channel) return;
    const filter = getEventFilter(event as WsEvent);
    const targets = channelMap.get(channel);
    if (!targets) return;

    for (const ws of targets) {
      const ctx = clients.get(ws);
      if (!ctx) continue;
      const matched = ctx.subscriptions.some((sub) =>
        matchChannel(sub, { name: channel, symbol: filter.symbol, interval: filter.interval, period: filter.period }),
      );
      if (!matched) continue;
      safeSend(ws, {
        type: 'event',
        channel,
        symbol: filter.symbol,
        interval: filter.interval,
        period: filter.period,
        payload: event,
      });
    }
  });

  return {
    port,
    close: () => {
      clearInterval(heartbeat);
      wss.close();
    },
  };
}

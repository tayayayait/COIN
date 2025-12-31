import { CandleInterval } from '../../domain/types';

export type ChannelName =
  | 'ticker'
  | 'orderbook'
  | 'trade'
  | 'candle'
  | 'position'
  | 'ranking'
  | 'balance'
  | 'reward';

export type RankingPeriod = 'DAILY' | 'WEEKLY' | 'MONTHLY';

export interface ChannelRequest {
  name: ChannelName;
  symbol?: string;
  interval?: CandleInterval;
  period?: RankingPeriod;
}

export interface SubscribeMessage {
  type: 'subscribe';
  channels: ChannelRequest[];
}

export interface UnsubscribeMessage {
  type: 'unsubscribe';
  channels: ChannelRequest[];
}

export interface PingMessage {
  type: 'ping';
  ts?: number;
}

export type ClientMessage = SubscribeMessage | UnsubscribeMessage | PingMessage;

export interface AckMessage {
  type: 'subscribed' | 'unsubscribed';
  channels: ChannelRequest[];
  ts: number;
}

export interface ErrorMessage {
  type: 'error';
  code: string;
  message: string;
  ts: number;
}

export interface PongMessage {
  type: 'pong';
  ts: number;
}

export interface EventMessage<TPayload> {
  type: 'event';
  channel: ChannelName;
  symbol?: string;
  interval?: CandleInterval;
  period?: RankingPeriod;
  payload: TPayload;
}

export type ServerMessage<TPayload = unknown> =
  | AckMessage
  | ErrorMessage
  | PongMessage
  | EventMessage<TPayload>;

export const matchChannel = (
  request: ChannelRequest,
  event: { name: ChannelName; symbol?: string; interval?: CandleInterval; period?: RankingPeriod },
): boolean => {
  if (request.name !== event.name) return false;
  if (request.symbol && event.symbol && request.symbol !== event.symbol) return false;
  if (request.interval && event.interval && request.interval !== event.interval) return false;
  if (request.period && event.period && request.period !== event.period) return false;
  return true;
};

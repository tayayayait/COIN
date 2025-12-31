import {
  CandleInterval,
  InstrumentType,
  OrderStatus,
  OrderType,
  PositionStatus,
  Side,
} from './types';

export interface WsEnvelope<TType extends string, TPayload> {
  type: TType;
  ts: number;
  seq?: number;
  payload: TPayload;
}

export interface TickerPayload {
  symbol: string;
  instrument: InstrumentType;
  lastPrice: number;
  markPrice: number;
  indexPrice?: number;
  change24h: number;
  volume24h: number;
  fundingRate?: number;
}

export type TickerEvent = WsEnvelope<'ticker.update', TickerPayload>;

export interface OrderBookLevel {
  price: number;
  qty: number;
}

export interface OrderBookPayload {
  symbol: string;
  bids: OrderBookLevel[];
  asks: OrderBookLevel[];
  updateId: number;
  action: 'snapshot' | 'update';
}

export type OrderBookEvent = WsEnvelope<'orderbook.update', OrderBookPayload>;

export interface TradePayload {
  symbol: string;
  tradeId: string;
  price: number;
  qty: number;
  side: Side;
}

export type TradeEvent = WsEnvelope<'trade.update', TradePayload>;

export interface CandlePayload {
  symbol: string;
  interval: CandleInterval;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  startTime: number;
  endTime: number;
  isFinal: boolean;
}

export type CandleEvent = WsEnvelope<'candle.update', CandlePayload>;

export interface OrderPayload {
  orderId: string;
  symbol: string;
  side: Side;
  type: OrderType;
  status: OrderStatus;
  qty: number;
  filledQty: number;
  avgPrice?: number;
  price?: number;
}

export type OrderEvent = WsEnvelope<'order.update', OrderPayload>;

export interface PositionPayload {
  positionId: string;
  symbol: string;
  side: Side;
  status: PositionStatus;
  size: number;
  entryPrice: number;
  markPrice: number;
  pnl: number;
  pnlPct: number;
  leverage: number;
  liqPrice: number;
}

export type PositionEvent = WsEnvelope<'position.update', PositionPayload>;

export interface BalancePayload {
  asset: string;
  total: number;
  available: number;
  locked: number;
}

export type BalanceEvent = WsEnvelope<'balance.update', BalancePayload>;

export interface RankingEntry {
  rank: number;
  userId: string;
  username: string;
  roiPct: number;
  pnl: number;
  maxDrawdownPct: number;
}

export interface RankingPayload {
  period: 'DAILY' | 'WEEKLY' | 'MONTHLY';
  entries: RankingEntry[];
}

export type RankingEvent = WsEnvelope<'ranking.update', RankingPayload>;

export interface RewardPayload {
  points: number;
  reason: string;
  balance: number;
}

export type RewardEvent = WsEnvelope<'reward.update', RewardPayload>;

export type WsEvent =
  | TickerEvent
  | OrderBookEvent
  | TradeEvent
  | CandleEvent
  | OrderEvent
  | PositionEvent
  | BalanceEvent
  | RankingEvent
  | RewardEvent;

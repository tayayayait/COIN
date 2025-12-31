import { InstrumentType, MarginMode, OrderStatus, OrderType, PositionStatus, Side, TimeInForce } from '../../domain/types';

export type LedgerType =
  | 'DEPOSIT'
  | 'WITHDRAW'
  | 'TRADE_FEE'
  | 'FUNDING'
  | 'PNL_REALIZED'
  | 'REWARD'
  | 'ADJUSTMENT';

export type LiquidityType = 'MAKER' | 'TAKER';

export interface AccountState {
  id: string;
  userId: string;
  instrumentType: InstrumentType;
  currency: string;
  marginMode: MarginMode;
  leverageMax: number;
  equity: number;
  availableMargin: number;
  unrealizedPnl: number;
  realizedPnl: number;
}

export interface PositionState {
  id: string;
  userId: string;
  symbol: string;
  instrumentType: InstrumentType;
  side: Side;
  status: PositionStatus;
  size: number;
  entryPrice: number;
  markPrice: number;
  leverage: number;
  marginMode: MarginMode;
  unrealizedPnl: number;
  realizedPnl: number;
  liqPrice: number;
  openedAt: number;
  closedAt?: number;
  updatedAt: number;
}

export interface EngineOrder {
  id: string;
  userId: string;
  accountId: string;
  symbol: string;
  instrumentType: InstrumentType;
  side: Side;
  type: OrderType;
  status: OrderStatus;
  timeInForce: TimeInForce;
  qty: number;
  price?: number;
  stopPrice?: number;
  filledQty: number;
  avgPrice?: number;
  fee: number;
  leverage: number;
  marginMode: MarginMode;
  reduceOnly: boolean;
  clientOrderId?: string;
  resting: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface OrderRequest {
  userId: string;
  accountId: string;
  symbol: string;
  instrumentType: InstrumentType;
  side: Side;
  type: OrderType;
  timeInForce?: TimeInForce;
  qty: number;
  price?: number;
  stopPrice?: number;
  leverage: number;
  marginMode: MarginMode;
  reduceOnly?: boolean;
  clientOrderId?: string;
}

export interface TradeFill {
  id: string;
  orderId: string;
  userId: string;
  symbol: string;
  side: Side;
  price: number;
  qty: number;
  notional: number;
  fee: number;
  liquidity: LiquidityType;
  executedAt: number;
}

export interface LedgerEntry {
  id: string;
  userId: string;
  accountId?: string;
  walletId?: string;
  type: LedgerType;
  currency: string;
  amount: number;
  balanceAfter?: number;
  refType?: string;
  refId?: string;
  createdAt: number;
  meta?: Record<string, unknown>;
}

export interface OrderResult {
  order: EngineOrder;
  trades: TradeFill[];
  account?: AccountState;
  position?: PositionState;
  ledger: LedgerEntry[];
  reason?: string;
}

export interface PriceUpdateResult {
  orders: EngineOrder[];
  trades: TradeFill[];
  positions: PositionState[];
  ledger: LedgerEntry[];
}

export interface FundingResult {
  positions: PositionState[];
  ledger: LedgerEntry[];
}

export type Side = 'Long' | 'Short';
export type OrderType = 'Market' | 'Limit' | 'Stop';
export type InstrumentType = 'CRYPTO' | 'US';

export interface Market {
  symbol: string;
  name: string;
  price: number;
  change24h: number;
  volume: number;
  type: InstrumentType;
  isFavorite: boolean;
}

export interface Position {
  id: string;
  symbol: string;
  side: Side;
  size: number;
  entryPrice: number;
  markPrice: number;
  leverage: number;
  pnl: number;
  pnlPercent: number;
  liqPrice: number;
}

export interface Order {
  id: string;
  symbol: string;
  side: Side;
  type: OrderType;
  qty: number;
  price?: number;
  status: 'Open' | 'Filled' | 'Cancelled';
  timestamp: number;
}

export interface PortfolioStats {
  totalEquity: number;
  availableMargin: number;
  dailyPnL: number;
  dailyPnLPercent: number;
  winRate: number;
  maxDrawdown: number;
}

export interface Mission {
  id: string;
  title: string;
  progress: number;
  total: number;
  reward: string;
  status: 'Active' | 'Claimed' | 'Completed';
}

export interface UserRank {
  rank: number;
  username: string;
  metricValue: number; // e.g., Return % or Profit
  isMe: boolean;
}

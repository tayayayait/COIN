import { InstrumentType, MarginMode } from './types';

export interface LeverageLimit {
  min: number;
  max: number;
  step: number;
}

export interface FeeSchedule {
  maker: number;
  taker: number;
  liquidation: number;
}

export interface MaintenanceMarginRule {
  rate: number;
}

export interface InstrumentRules {
  quoteCurrency: string;
  leverage: LeverageLimit;
  fee: FeeSchedule;
  maintenance: MaintenanceMarginRule;
  pricePrecision: number;
  qtyPrecision: number;
  minNotional: number;
}

export interface TradingRules {
  marginMode: MarginMode;
  instruments: Record<InstrumentType, InstrumentRules>;
}

export const DEFAULT_TRADING_RULES: TradingRules = {
  marginMode: 'ISOLATED',
  instruments: {
    CRYPTO: {
      quoteCurrency: 'USDT',
      leverage: { min: 1, max: 50, step: 1 },
      fee: { maker: 0.0002, taker: 0.0004, liquidation: 0.001 },
      maintenance: { rate: 0.005 },
      pricePrecision: 2,
      qtyPrecision: 4,
      minNotional: 5,
    },
    US_STOCK: {
      quoteCurrency: 'USD',
      leverage: { min: 1, max: 5, step: 1 },
      fee: { maker: 0.0001, taker: 0.0002, liquidation: 0.0005 },
      maintenance: { rate: 0.01 },
      pricePrecision: 2,
      qtyPrecision: 3,
      minNotional: 1,
    },
  },
};

export interface RankingRules {
  roiWeight: number;
  pnlWeight: number;
  drawdownWeight: number;
  minTrades: number;
  minEquity: number;
}

export const DEFAULT_RANKING_RULES: RankingRules = {
  roiWeight: 100,
  pnlWeight: 1,
  drawdownWeight: 10,
  minTrades: 1,
  minEquity: 10,
};

export interface RewardRules {
  basePointsPerDay: number;
  roiMultiplier: number;
  pnlMultiplier: number;
  tradeCountBonus: number;
  streakBonusPerDay: number;
  maxDailyPoints: number;
  minRoiPct: number;
}

export const DEFAULT_REWARD_RULES: RewardRules = {
  basePointsPerDay: 10,
  roiMultiplier: 5,
  pnlMultiplier: 0.01,
  tradeCountBonus: 0.5,
  streakBonusPerDay: 2,
  maxDailyPoints: 500,
  minRoiPct: 0,
};

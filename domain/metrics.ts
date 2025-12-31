import { Side } from './types';
import { DEFAULT_RANKING_RULES, DEFAULT_REWARD_RULES } from './requirements';

export interface PnlInput {
  side: Side;
  entryPrice: number;
  markPrice: number;
  qty: number;
}

export interface LiquidationInput {
  side: Side;
  entryPrice: number;
  leverage: number;
  maintenanceMarginRate: number;
}

export interface RankingInput {
  roiPct: number;
  pnl: number;
  maxDrawdownPct: number;
  trades: number;
  equity: number;
}

export interface RewardInput {
  roiPct: number;
  pnl: number;
  tradeCount: number;
  streakDays: number;
}

export function calcNotional(qty: number, price: number): number {
  return qty * price;
}

export function calcInitialMargin(notional: number, leverage: number): number {
  if (leverage <= 0) return 0;
  return notional / leverage;
}

export function calcMaintenanceMargin(notional: number, maintenanceMarginRate: number): number {
  return notional * maintenanceMarginRate;
}

export function calcUnrealizedPnl(input: PnlInput): number {
  const { side, entryPrice, markPrice, qty } = input;
  if (side === 'LONG') {
    return (markPrice - entryPrice) * qty;
  }
  return (entryPrice - markPrice) * qty;
}

export function calcRoiPct(equity: number, initialEquity: number): number {
  if (initialEquity <= 0) return 0;
  return ((equity - initialEquity) / initialEquity) * 100;
}

export function calcLiquidationPrice(input: LiquidationInput): number {
  const { side, entryPrice, leverage, maintenanceMarginRate } = input;
  if (leverage <= 0) return entryPrice;
  const invLev = 1 / leverage;
  if (side === 'LONG') {
    return entryPrice * (1 + maintenanceMarginRate - invLev);
  }
  return entryPrice * (1 - maintenanceMarginRate + invLev);
}

export function calcMaxDrawdownPct(equityCurve: number[]): number {
  let peak = Number.NEGATIVE_INFINITY;
  let maxDrawdown = 0;
  for (const equity of equityCurve) {
    if (equity > peak) {
      peak = equity;
      continue;
    }
    const drawdown = peak > 0 ? ((peak - equity) / peak) * 100 : 0;
    if (drawdown > maxDrawdown) {
      maxDrawdown = drawdown;
    }
  }
  return maxDrawdown;
}

export function calcRankingScore(input: RankingInput): number {
  const rules = DEFAULT_RANKING_RULES;
  if (input.trades < rules.minTrades || input.equity < rules.minEquity) {
    return Number.NEGATIVE_INFINITY;
  }
  return (
    input.roiPct * rules.roiWeight +
    input.pnl * rules.pnlWeight -
    input.maxDrawdownPct * rules.drawdownWeight
  );
}

export function calcRewardPoints(input: RewardInput): number {
  const rules = DEFAULT_REWARD_RULES;
  const roiComponent = Math.max(0, input.roiPct - rules.minRoiPct) * rules.roiMultiplier;
  const pnlComponent = Math.max(0, input.pnl) * rules.pnlMultiplier;
  const activityComponent = input.tradeCount * rules.tradeCountBonus;
  const streakComponent = input.streakDays * rules.streakBonusPerDay;
  const points =
    rules.basePointsPerDay +
    roiComponent +
    pnlComponent +
    activityComponent +
    streakComponent;
  return Math.min(points, rules.maxDailyPoints);
}

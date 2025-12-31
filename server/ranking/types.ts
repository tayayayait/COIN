import { RankingPeriod } from '../realtime/protocol';

export interface PerformanceSnapshot {
  userId: string;
  username?: string;
  period: RankingPeriod;
  periodStart: string;
  periodEnd: string;
  equityCurve: number[];
  pnl: number;
  tradeCount: number;
  streakDays?: number;
}

export interface RankingEntry {
  userId: string;
  username: string;
  roiPct: number;
  pnl: number;
  maxDrawdownPct: number;
  trades: number;
  equity: number;
  score: number;
  rank: number;
}

export interface RankingSnapshot {
  period: RankingPeriod;
  periodStart: string;
  periodEnd: string;
  computedAt: number;
  entries: RankingEntry[];
}

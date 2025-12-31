import { PerformanceSnapshot, RankingSnapshot } from './types';

const performance = new Map<string, PerformanceSnapshot>();
const rankings = new Map<string, RankingSnapshot>();

const key = (period: string, periodStart: string, userId?: string) =>
  userId ? `${period}:${periodStart}:${userId}` : `${period}:${periodStart}`;

export const PerformanceStore = {
  upsert: (snapshot: PerformanceSnapshot) => {
    performance.set(key(snapshot.period, snapshot.periodStart, snapshot.userId), snapshot);
  },
  listByPeriod: (period: string, periodStart: string) =>
    Array.from(performance.values()).filter((s) => s.period === period && s.periodStart === periodStart),
};

export const RankingStore = {
  save: (snapshot: RankingSnapshot) => {
    rankings.set(key(snapshot.period, snapshot.periodStart), snapshot);
  },
  get: (period: string, periodStart: string) => rankings.get(key(period, periodStart)),
};

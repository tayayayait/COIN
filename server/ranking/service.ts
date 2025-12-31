import { calcMaxDrawdownPct, calcRankingScore, calcRoiPct } from '../../domain/metrics';
import { UserStore } from '../storage/inMemory';
import { RewardService } from '../reward/service';
import { updateRankingCache } from './redis';
import { PerformanceStore, RankingStore } from './store';
import { PerformanceSnapshot, RankingEntry, RankingSnapshot } from './types';

const now = () => Date.now();

export class RankingService {
  constructor(private rewardService = new RewardService()) {}

  recordSnapshot(snapshot: PerformanceSnapshot) {
    PerformanceStore.upsert(snapshot);
  }

  computePeriod(params: { period: PerformanceSnapshot['period']; periodStart: string; periodEnd: string; snapshots?: PerformanceSnapshot[] }) {
    const snapshots =
      params.snapshots ?? PerformanceStore.listByPeriod(params.period, params.periodStart);

    const entries: RankingEntry[] = [];
    for (const snap of snapshots) {
      if (!snap.equityCurve.length) continue;
      const initialEquity = snap.equityCurve[0];
      const equity = snap.equityCurve[snap.equityCurve.length - 1];
      const roiPct = calcRoiPct(equity, initialEquity);
      const maxDrawdownPct = calcMaxDrawdownPct(snap.equityCurve);
      const score = calcRankingScore({
        roiPct,
        pnl: snap.pnl,
        maxDrawdownPct,
        trades: snap.tradeCount,
        equity,
      });
      if (score === Number.NEGATIVE_INFINITY) continue;
      const user = UserStore.findById(snap.userId);
      entries.push({
        userId: snap.userId,
        username: snap.username ?? user?.username ?? `user_${snap.userId.slice(0, 6)}`,
        roiPct,
        pnl: snap.pnl,
        maxDrawdownPct,
        trades: snap.tradeCount,
        equity,
        score,
        rank: 0,
      });
    }

    entries.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.roiPct !== a.roiPct) return b.roiPct - a.roiPct;
      return b.pnl - a.pnl;
    });

    entries.forEach((entry, idx) => {
      entry.rank = idx + 1;
    });

    const snapshot: RankingSnapshot = {
      period: params.period,
      periodStart: params.periodStart,
      periodEnd: params.periodEnd,
      computedAt: now(),
      entries,
    };

    RankingStore.save(snapshot);
    updateRankingCache({ period: params.period, dateKey: params.periodStart, entries }).catch(() => null);

    return snapshot;
  }

  payoutRewards(params: { snapshot: RankingSnapshot }) {
    const rewards = [];
    for (const entry of params.snapshot.entries) {
      const reward = this.rewardService.grantPoints({
        userId: entry.userId,
        roiPct: entry.roiPct,
        pnl: entry.pnl,
        tradeCount: entry.trades,
        streakDays: 0,
        reason: 'RANKING',
        meta: {
          period: params.snapshot.period,
          periodStart: params.snapshot.periodStart,
          periodEnd: params.snapshot.periodEnd,
          rank: entry.rank,
          score: entry.score,
        },
      });
      if (reward) rewards.push({ userId: entry.userId, points: reward.points, rank: entry.rank });
    }
    return rewards;
  }
}

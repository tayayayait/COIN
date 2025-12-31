import { randomUUID } from 'crypto';
import { RewardRules, DEFAULT_REWARD_RULES } from '../../domain/requirements';
import { calcRewardPoints } from '../../domain/metrics';
import { LedgerEntry } from '../engine/types';
import { LedgerStore, RewardStore, WalletStore } from '../storage/inMemory';

const now = () => Date.now();

export interface RewardInput {
  userId: string;
  roiPct: number;
  pnl: number;
  tradeCount: number;
  streakDays: number;
  reason: 'DAILY' | 'RANKING' | 'MISSION' | 'PROMO';
  meta?: Record<string, unknown>;
}

export interface RewardResult {
  points: number;
  ledger: LedgerEntry;
}

export class RewardService {
  constructor(private rules: RewardRules = DEFAULT_REWARD_RULES) {}

  grantPoints(input: RewardInput): RewardResult | null {
    const points = Math.floor(calcRewardPoints(input));
    if (points <= 0) return null;
    const wallet = WalletStore.getOrCreate(input.userId, 'POINT');
    wallet.total += points;
    wallet.available += points;
    wallet.updatedAt = now();
    WalletStore.update(wallet.id, wallet);

    const ledger: LedgerEntry = {
      id: randomUUID(),
      userId: input.userId,
      walletId: wallet.id,
      type: 'REWARD',
      currency: wallet.asset,
      amount: points,
      balanceAfter: wallet.total,
      createdAt: now(),
      refType: 'reward',
      refId: wallet.id,
      meta: input.meta,
    };

    LedgerStore.add(ledger);
    RewardStore.add({
      id: randomUUID(),
      userId: input.userId,
      points,
      reason: input.reason,
      metadata: input.meta,
      balanceAfter: wallet.total,
      createdAt: now(),
    });

    return { points, ledger };
  }
}

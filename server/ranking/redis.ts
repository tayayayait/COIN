import Redis from 'ioredis';
import { RankingEntry } from './types';

const redisUrl = process.env.REDIS_URL;
const redis = redisUrl ? new Redis(redisUrl, { lazyConnect: true }) : null;

const ensureConnected = async () => {
  if (!redis) return false;
  if (redis.status === 'ready') return true;
  if (redis.status === 'wait' || redis.status === 'connecting') return true;
  await redis.connect();
  return true;
};

export async function updateRankingCache(params: {
  period: string;
  dateKey: string;
  entries: RankingEntry[];
}) {
  if (!redis) return;
  await ensureConnected();
  const zsetKey = `rank:${params.period}:${params.dateKey}`;
  const metaKey = `${zsetKey}:meta`;

  if (params.entries.length === 0) return;
  const pipeline = redis.pipeline();
  for (const entry of params.entries) {
    pipeline.zadd(zsetKey, entry.score, `user:${entry.userId}`);
    pipeline.hset(metaKey, `user:${entry.userId}`, JSON.stringify({
      roiPct: entry.roiPct,
      pnl: entry.pnl,
      maxDrawdownPct: entry.maxDrawdownPct,
      trades: entry.trades,
      equity: entry.equity,
      rank: entry.rank,
      username: entry.username,
    }));
  }
  pipeline.expire(zsetKey, 60 * 60 * 24 * 7);
  pipeline.expire(metaKey, 60 * 60 * 24 * 7);
  await pipeline.exec();
}

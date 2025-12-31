# Ranking & Rewards Pipeline

## Overview
1) Collect performance snapshots per user and period.
2) Batch compute ROI / PnL / Max Drawdown.
3) Calculate ranking score and rank.
4) Update Redis ZSET cache.
5) Grant rewards and record ledger/reward history.

## Core files
- `server/ranking/service.ts`
- `server/ranking/store.ts`
- `server/ranking/redis.ts`
- `server/reward/service.ts`

## Snapshot shape
```json
{
  "userId": "...",
  "username": "trader01",
  "period": "DAILY",
  "periodStart": "2025-12-30",
  "periodEnd": "2025-12-30",
  "equityCurve": [1000, 1012, 980, 1040],
  "pnl": 40,
  "tradeCount": 12,
  "streakDays": 3
}
```

## Batch compute (HTTP)
`POST /rankings/compute`
```json
{
  "period": "DAILY",
  "periodStart": "2025-12-30",
  "periodEnd": "2025-12-30",
  "snapshots": [ ... ]
}
```

Returns the ranking snapshot + reward payouts.

## Redis keys
- `rank:{period}:{yyyy-mm-dd}` (ZSET)
- `rank:{period}:{yyyy-mm-dd}:meta` (HASH)

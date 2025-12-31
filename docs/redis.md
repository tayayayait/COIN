# Redis Key Design

## 1) Real-time rankings (ZSET)
- Key: `rank:{period}:{yyyy-mm-dd}`
  - Type: ZSET
  - Member: `user:{userId}`
  - Score: `rankingScore` (from domain/metrics.ts)
  - TTL: 2-7 days after period end

Optional metadata cache:
- Key: `rank:{period}:{yyyy-mm-dd}:meta`
  - Type: HASH
  - Field: `user:{userId}`
  - Value: JSON (roiPct, pnl, maxDrawdownPct, trades, equity)
  - TTL: same as ZSET

## 2) Real-time ticker cache
- Key: `ticker:{symbol}`
  - Type: HASH
  - Fields: lastPrice, markPrice, indexPrice, change24h, volume24h, ts
  - TTL: 5-30 seconds

## 3) Orderbook cache (optional)
- Key: `orderbook:{symbol}`
  - Type: STRING (JSON snapshot) or HASH (bids/asks)
  - TTL: 2-5 seconds

## 4) Session storage
- Key: `session:{sessionId}`
  - Type: STRING (JSON)
  - Fields: userId, createdAt, expiresAt, roles
  - TTL: session expiry

## 5) Rate limiting (WS/API)
- Key: `rl:{userId}:{route}:{window}`
  - Type: STRING (count)
  - TTL: window length

## 6) User live connection presence (optional)
- Key: `presence:{userId}`
  - Type: STRING (socketId or shardId)
  - TTL: heartbeat interval * 2

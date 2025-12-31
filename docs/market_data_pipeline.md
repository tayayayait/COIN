# Market Data Pipeline

## Overview
1) Binance WebSocket connects to combined streams (ticker, trade, depth, kline).
2) Stream payloads are normalized into domain events (`domain/events.ts`).
3) Candle updates are published directly; gaps are backfilled via REST.
4) Internal `RealtimeBus` broadcasts events to downstream modules (WS gateway, cache, ranking, etc).

## Key files
- `server/index.ts`: wiring + normalization
- `server/binance/wsClient.ts`: reconnect + heartbeat
- `server/binance/rest.ts`: kline backfill
- `server/market/candleAggregator.ts`: kline aggregation
- `server/market/gapBackfill.ts`: gap detection + REST fill
- `server/realtime/bus.ts`: internal pub/sub

## Runtime notes
- Backfill is triggered when new candle startTime > last endTime + 1
- Cache/PubSub is in-memory for now; can be replaced with Redis pub/sub later
- Binance WS constraints: max 1024 streams per connection, 24h connection limit, server ping every 20s (pong required)

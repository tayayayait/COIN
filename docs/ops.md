# Ops and Runbook

## Services
- HTTP API: `server/http.ts` (port `API_PORT`, default 4020)
- WS Gateway + Market ingest: `server/index.ts` (port `WS_PORT`, default 4010)

## Local run
```bash
npm install
npm run server:ws
npm run server:api
```

## Health & metrics
- `GET /health`
- `GET /metrics` (simple JSON counters)

## Load test (WS)
```bash
npm run loadtest:ws -- --url=ws://localhost:4010 --connections=100 --duration=30 --symbol=BTCUSDT
```

## Env vars
See `.env.example`.

## Failure handling (baseline)
- If WS disconnects: reconnect with backoff (client) + server heartbeat terminates stale clients.
- Redis cache failures: ranking updates are best-effort; continue without failing the batch.

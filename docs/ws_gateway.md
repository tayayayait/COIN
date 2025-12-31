# WebSocket Gateway

## Server -> Client Event Contract
Payloads are wrapped in a common envelope:

```json
{
  "type": "event",
  "channel": "ticker|orderbook|trade|candle|position|ranking|balance|reward",
  "symbol": "BTCUSDT",
  "interval": "1m",
  "period": "DAILY|WEEKLY|MONTHLY",
  "payload": { "type": "ticker.update", "ts": 0, "payload": {} }
}
```

`payload` is a domain event from `domain/events.ts`.

## Client -> Server

Subscribe:
```json
{
  "type": "subscribe",
  "channels": [
    { "name": "orderbook", "symbol": "BTCUSDT" },
    { "name": "candle", "symbol": "BTCUSDT", "interval": "1m" }
  ]
}
```

Unsubscribe:
```json
{
  "type": "unsubscribe",
  "channels": [
    { "name": "orderbook", "symbol": "BTCUSDT" }
  ]
}
```

Ping:
```json
{ "type": "ping" }
```

## Acks / Errors
- `subscribed` / `unsubscribed` with the accepted channel list
- `error` with `code` and `message`
- `pong` for heartbeat

## Rate Limits / Heartbeat
- Fixed window limit: 100 messages per 5 seconds per connection
- Server ping interval: 20 seconds (close if no pong within 40 seconds)

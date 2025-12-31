# Mock Matching Engine

## Scope
- Market/Limit/Stop order handling
- Position/PNL/margin updates (isolated)
- Fee, funding, liquidation handling
- Order state transitions + ledger entries

## Core files
- `server/engine/engine.ts`
- `server/engine/types.ts`

## Key behaviors
- Market orders fill immediately at mark price.
- Limit orders fill immediately if marketable, otherwise rest and fill on price update.
- Stop orders trigger on price crossing stop price and fill as taker.
- Reduce-only orders only close existing opposite positions; if no position, reject.
- Liquidation is triggered when mark price crosses `liqPrice` (per `domain/metrics.ts`).
- Funding payments apply per symbol to open positions.

## Ledger entries
- TRADE_FEE on every execution
- PNL_REALIZED when closing or liquidating
- FUNDING on funding events

## Notes
- In-memory engine for now (no persistence).
- One-way position netting is assumed (single position per user+symbol).

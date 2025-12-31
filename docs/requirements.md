# Requirements and Data Definitions

This file captures the agreed defaults for the mock trading simulator. All values are configurable.

## Instruments
- CRYPTO: quoted in USDT, leverage 1-50
- US_STOCK: quoted in USD, leverage 1-5

## Order Types
- MARKET
- LIMIT
- STOP

## Fees (default)
- CRYPTO: maker 0.02%, taker 0.04%, liquidation 0.10%
- US_STOCK: maker 0.01%, taker 0.02%, liquidation 0.05%

## Margin and Liquidation (isolated)
- Initial margin = notional / leverage
- Maintenance margin = notional * maintenanceMarginRate
- Unrealized PnL (long) = (mark - entry) * qty
- Unrealized PnL (short) = (entry - mark) * qty
- Liquidation price (long) = entry * (1 + mmr - 1/leverage)
- Liquidation price (short) = entry * (1 - mmr + 1/leverage)

## Ranking Formula (default)
Ranking score = ROI% * roiWeight + PnL * pnlWeight - MaxDrawdown% * drawdownWeight

Default weights:
- roiWeight: 100
- pnlWeight: 1
- drawdownWeight: 10
- minTrades: 1
- minEquity: 10

## Reward Formula (default)
Daily points = base + max(0, ROI% - minRoiPct) * roiMultiplier
               + max(0, PnL) * pnlMultiplier
               + tradeCount * tradeCountBonus
               + streakDays * streakBonusPerDay
Cap = maxDailyPoints

Default parameters:
- basePointsPerDay: 10
- roiMultiplier: 5
- pnlMultiplier: 0.01
- tradeCountBonus: 0.5
- streakBonusPerDay: 2
- maxDailyPoints: 500
- minRoiPct: 0

## WebSocket Event Schema (server -> client)
- ticker.update
- orderbook.update
- trade.update
- candle.update
- order.update
- position.update
- balance.update
- ranking.update
- reward.update

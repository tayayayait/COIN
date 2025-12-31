# Database Schema (PostgreSQL)

This schema supports simulated trading with positions, orders, rewards, and rankings. All values are mutable via migrations.

## Core tables
- users: account identity and auth provider linkage
- accounts: per-user trading account by instrument type (CRYPTO/US_STOCK)
- wallets: per-user asset balances (USD/USDT/BTC etc.)
- orders: user orders and lifecycle status
- trades: executions tied to orders
- positions: open/closed positions and PnL
- ledger: immutable money/point movements (single-entry for now)
- rewards: points history
- rankings: periodic ranking snapshots

## Enums
- instrument_type: CRYPTO, US_STOCK
- side: LONG, SHORT
- order_type: MARKET, LIMIT, STOP
- order_status: NEW, PARTIALLY_FILLED, FILLED, CANCELED, REJECTED, EXPIRED
- position_status: OPEN, CLOSED, LIQUIDATED
- margin_mode: ISOLATED, CROSS
- time_in_force: GTC, IOC, FOK
- ledger_type: DEPOSIT, WITHDRAW, TRADE_FEE, FUNDING, PNL_REALIZED, REWARD, ADJUSTMENT
- reward_reason: DAILY, MISSION, RANKING, PROMO
- ranking_period: DAILY, WEEKLY, MONTHLY
- trade_liquidity: MAKER, TAKER
- auth_provider: LOCAL, GOOGLE, KAKAO, NAVER, APPLE, GITHUB
- user_status: ACTIVE, SUSPENDED, DELETED

## Index strategy (high level)
- orders: (user_id, created_at), (symbol, created_at), (status, created_at)
- trades: (user_id, executed_at), (symbol, executed_at), (order_id)
- positions: (user_id, status), (symbol, status), unique open position per user+symbol+side
- rankings: (period, period_start, score desc), (period, period_start, rank)

## Notes
- `accounts` holds equity/available margin for fast reads; `ledger` is source-of-truth for balance changes.
- `orders` include `client_order_id` for idempotency.
- `positions_open_unique` ensures only one OPEN position per user+symbol+side.

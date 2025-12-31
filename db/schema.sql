BEGIN;

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "citext";

CREATE TYPE instrument_type AS ENUM ('CRYPTO', 'US_STOCK');
CREATE TYPE side AS ENUM ('LONG', 'SHORT');
CREATE TYPE order_type AS ENUM ('MARKET', 'LIMIT', 'STOP');
CREATE TYPE order_status AS ENUM ('NEW', 'PARTIALLY_FILLED', 'FILLED', 'CANCELED', 'REJECTED', 'EXPIRED');
CREATE TYPE position_status AS ENUM ('OPEN', 'CLOSED', 'LIQUIDATED');
CREATE TYPE margin_mode AS ENUM ('ISOLATED', 'CROSS');
CREATE TYPE time_in_force AS ENUM ('GTC', 'IOC', 'FOK');
CREATE TYPE ledger_type AS ENUM ('DEPOSIT', 'WITHDRAW', 'TRADE_FEE', 'FUNDING', 'PNL_REALIZED', 'REWARD', 'ADJUSTMENT');
CREATE TYPE reward_reason AS ENUM ('DAILY', 'MISSION', 'RANKING', 'PROMO');
CREATE TYPE ranking_period AS ENUM ('DAILY', 'WEEKLY', 'MONTHLY');
CREATE TYPE trade_liquidity AS ENUM ('MAKER', 'TAKER');
CREATE TYPE auth_provider AS ENUM ('LOCAL', 'GOOGLE', 'KAKAO', 'NAVER', 'APPLE', 'GITHUB');
CREATE TYPE user_status AS ENUM ('ACTIVE', 'SUSPENDED', 'DELETED');

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email CITEXT,
  username TEXT NOT NULL,
  password_hash TEXT,
  provider auth_provider NOT NULL DEFAULT 'LOCAL',
  provider_id TEXT,
  status user_status NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX users_email_unique ON users (email) WHERE email IS NOT NULL;
CREATE UNIQUE INDEX users_provider_unique ON users (provider, provider_id) WHERE provider_id IS NOT NULL;
CREATE UNIQUE INDEX users_username_unique ON users (username);

CREATE TABLE accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  instrument_type instrument_type NOT NULL,
  currency TEXT NOT NULL,
  margin_mode margin_mode NOT NULL DEFAULT 'ISOLATED',
  leverage_max INTEGER NOT NULL DEFAULT 1,
  equity NUMERIC(20, 8) NOT NULL DEFAULT 0,
  available_margin NUMERIC(20, 8) NOT NULL DEFAULT 0,
  unrealized_pnl NUMERIC(20, 8) NOT NULL DEFAULT 0,
  realized_pnl NUMERIC(20, 8) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX accounts_user_instrument_unique ON accounts (user_id, instrument_type);

CREATE TABLE wallets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  asset TEXT NOT NULL,
  total NUMERIC(20, 8) NOT NULL DEFAULT 0,
  available NUMERIC(20, 8) NOT NULL DEFAULT 0,
  locked NUMERIC(20, 8) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX wallets_user_asset_unique ON wallets (user_id, asset);

CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  account_id UUID NOT NULL REFERENCES accounts(id),
  symbol TEXT NOT NULL,
  instrument_type instrument_type NOT NULL,
  side side NOT NULL,
  type order_type NOT NULL,
  status order_status NOT NULL,
  time_in_force time_in_force NOT NULL DEFAULT 'GTC',
  qty NUMERIC(20, 8) NOT NULL,
  price NUMERIC(20, 8),
  stop_price NUMERIC(20, 8),
  filled_qty NUMERIC(20, 8) NOT NULL DEFAULT 0,
  avg_price NUMERIC(20, 8),
  fee NUMERIC(20, 8) NOT NULL DEFAULT 0,
  leverage INTEGER NOT NULL,
  margin_mode margin_mode NOT NULL,
  reduce_only BOOLEAN NOT NULL DEFAULT FALSE,
  client_order_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX orders_user_created_idx ON orders (user_id, created_at DESC);
CREATE INDEX orders_symbol_created_idx ON orders (symbol, created_at DESC);
CREATE INDEX orders_status_created_idx ON orders (status, created_at DESC);
CREATE UNIQUE INDEX orders_client_order_unique ON orders (user_id, client_order_id) WHERE client_order_id IS NOT NULL;

CREATE TABLE trades (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id),
  user_id UUID NOT NULL REFERENCES users(id),
  symbol TEXT NOT NULL,
  instrument_type instrument_type NOT NULL,
  side side NOT NULL,
  price NUMERIC(20, 8) NOT NULL,
  qty NUMERIC(20, 8) NOT NULL,
  notional NUMERIC(20, 8) NOT NULL,
  fee NUMERIC(20, 8) NOT NULL DEFAULT 0,
  liquidity trade_liquidity NOT NULL,
  executed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX trades_user_executed_idx ON trades (user_id, executed_at DESC);
CREATE INDEX trades_symbol_executed_idx ON trades (symbol, executed_at DESC);
CREATE INDEX trades_order_idx ON trades (order_id);

CREATE TABLE positions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  account_id UUID NOT NULL REFERENCES accounts(id),
  symbol TEXT NOT NULL,
  instrument_type instrument_type NOT NULL,
  side side NOT NULL,
  status position_status NOT NULL,
  size NUMERIC(20, 8) NOT NULL,
  entry_price NUMERIC(20, 8) NOT NULL,
  mark_price NUMERIC(20, 8) NOT NULL,
  leverage INTEGER NOT NULL,
  margin_mode margin_mode NOT NULL,
  unrealized_pnl NUMERIC(20, 8) NOT NULL DEFAULT 0,
  realized_pnl NUMERIC(20, 8) NOT NULL DEFAULT 0,
  liq_price NUMERIC(20, 8),
  opened_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  closed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX positions_user_status_idx ON positions (user_id, status);
CREATE INDEX positions_symbol_status_idx ON positions (symbol, status);
CREATE UNIQUE INDEX positions_open_unique ON positions (user_id, symbol, side) WHERE status = 'OPEN';

CREATE TABLE ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  account_id UUID REFERENCES accounts(id),
  wallet_id UUID REFERENCES wallets(id),
  type ledger_type NOT NULL,
  currency TEXT NOT NULL,
  amount NUMERIC(20, 8) NOT NULL,
  balance_after NUMERIC(20, 8),
  ref_type TEXT,
  ref_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ledger_user_created_idx ON ledger (user_id, created_at DESC);
CREATE INDEX ledger_ref_idx ON ledger (ref_type, ref_id);

CREATE TABLE rewards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  points INTEGER NOT NULL,
  reason reward_reason NOT NULL,
  metadata JSONB,
  balance_after INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX rewards_user_created_idx ON rewards (user_id, created_at DESC);

CREATE TABLE rankings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  period ranking_period NOT NULL,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  user_id UUID NOT NULL REFERENCES users(id),
  roi_pct NUMERIC(10, 4) NOT NULL,
  pnl NUMERIC(20, 8) NOT NULL,
  max_drawdown_pct NUMERIC(10, 4) NOT NULL,
  trades INTEGER NOT NULL,
  equity NUMERIC(20, 8) NOT NULL,
  score NUMERIC(20, 8) NOT NULL,
  rank INTEGER,
  computed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX rankings_unique ON rankings (period, period_start, user_id);
CREATE INDEX rankings_period_score_idx ON rankings (period, period_start, score DESC);
CREATE INDEX rankings_period_rank_idx ON rankings (period, period_start, rank);

COMMIT;

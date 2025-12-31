import { CandleInterval } from '../domain/types';

export const BINANCE_REST_BASE = 'https://api.binance.com';
export const BINANCE_WS_BASE = 'wss://stream.binance.com:9443/stream';

export const DEFAULT_SYMBOLS = ['BTCUSDT', 'ETHUSDT'];

export const DEFAULT_INTERVALS: CandleInterval[] = ['1m', '5m', '1h'];

export const DEPTH_LEVELS = 20;
export const DEPTH_UPDATE_MS = 100;

export const RECONNECT_MIN_DELAY_MS = 500;
export const RECONNECT_MAX_DELAY_MS = 20_000;
export const HEARTBEAT_INTERVAL_MS = 20_000;

export const REST_KLINE_LIMIT = 1000;

export const WS_PORT = 4010;

export const BINANCE_MAX_STREAMS = 1024;
export const BINANCE_MAX_CONNECTION_AGE_MS = 23 * 60 * 60 * 1000;

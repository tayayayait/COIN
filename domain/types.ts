export type InstrumentType = 'CRYPTO' | 'US_STOCK';
export type Side = 'LONG' | 'SHORT';
export type OrderType = 'MARKET' | 'LIMIT' | 'STOP';
export type OrderStatus = 'NEW' | 'PARTIALLY_FILLED' | 'FILLED' | 'CANCELED' | 'REJECTED' | 'EXPIRED';
export type PositionStatus = 'OPEN' | 'CLOSED' | 'LIQUIDATED';
export type MarginMode = 'ISOLATED' | 'CROSS';
export type TimeInForce = 'GTC' | 'IOC' | 'FOK';
export type CandleInterval = '1m' | '5m' | '15m' | '1h' | '4h' | '1d';

export interface BinanceCombinedStream<T> {
  stream: string;
  data: T;
}

export interface BinanceTicker {
  e: '24hrTicker';
  E: number;
  s: string;
  c: string;
  o: string;
  h: string;
  l: string;
  v: string;
  P: string;
}

export interface BinanceTrade {
  e: 'trade';
  E: number;
  s: string;
  t: number;
  p: string;
  q: string;
  m: boolean;
}

export interface BinanceDepth {
  e: 'depthUpdate';
  E: number;
  s: string;
  u: number;
  b: [string, string][];
  a: [string, string][];
}

export interface BinanceKline {
  e: 'kline';
  E: number;
  s: string;
  k: {
    t: number;
    T: number;
    s: string;
    i: string;
    f: number;
    L: number;
    o: string;
    c: string;
    h: string;
    l: string;
    v: string;
    n: number;
    x: boolean;
  };
}

export type BinanceStreamPayload = BinanceTicker | BinanceTrade | BinanceDepth | BinanceKline;

import { CandleInterval } from '../../domain/types';

export type StreamType = 'ticker' | 'trade' | 'depth' | 'kline';

export interface StreamConfig {
  symbol: string;
  types: StreamType[];
  intervals?: CandleInterval[];
  depthLevels?: number;
  depthUpdateMs?: number;
}

const normalizeSymbol = (symbol: string) => symbol.toLowerCase();

export function buildStreamNames(configs: StreamConfig[]): string[] {
  const streams = new Set<string>();
  for (const cfg of configs) {
    const symbol = normalizeSymbol(cfg.symbol);
    for (const type of cfg.types) {
      if (type === 'ticker') {
        streams.add(`${symbol}@ticker`);
      } else if (type === 'trade') {
        streams.add(`${symbol}@trade`);
      } else if (type === 'depth') {
        const level = cfg.depthLevels ?? 20;
        const speed = cfg.depthUpdateMs ?? 100;
        streams.add(`${symbol}@depth${level}@${speed}ms`);
      } else if (type === 'kline') {
        const intervals = cfg.intervals ?? ['1m'];
        for (const interval of intervals) {
          streams.add(`${symbol}@kline_${interval}`);
        }
      }
    }
  }
  return Array.from(streams);
}

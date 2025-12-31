import { CandleInterval } from '../../domain/types';

export interface Candle {
  symbol: string;
  interval: CandleInterval;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  startTime: number;
  endTime: number;
  isFinal: boolean;
}

const intervalMsMap: Record<CandleInterval, number> = {
  '1m': 60_000,
  '5m': 300_000,
  '15m': 900_000,
  '1h': 3_600_000,
  '4h': 14_400_000,
  '1d': 86_400_000,
};

export function intervalToMs(interval: CandleInterval): number {
  return intervalMsMap[interval];
}

export function buildEmptyCandle(params: {
  symbol: string;
  interval: CandleInterval;
  startTime: number;
  price: number;
}): Candle {
  const endTime = params.startTime + intervalToMs(params.interval) - 1;
  return {
    symbol: params.symbol,
    interval: params.interval,
    open: params.price,
    high: params.price,
    low: params.price,
    close: params.price,
    volume: 0,
    startTime: params.startTime,
    endTime,
    isFinal: false,
  };
}

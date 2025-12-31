import { CandleInterval } from '../../domain/types';
import { intervalToMs } from './candles';
import { fetchKlines, RestKline } from '../binance/rest';

export interface GapFillResult {
  symbol: string;
  interval: CandleInterval;
  candles: RestKline[];
}

export async function backfillGap(params: {
  symbol: string;
  interval: CandleInterval;
  lastEndTime: number;
  nextStartTime: number;
}): Promise<GapFillResult | null> {
  const span = intervalToMs(params.interval);
  const expectedNext = params.lastEndTime + 1;
  if (params.nextStartTime <= expectedNext) return null;

  const klines: RestKline[] = [];
  let cursor = expectedNext;
  const endTime = params.nextStartTime - 1;
  while (cursor <= endTime) {
    const chunk = await fetchKlines({
      symbol: params.symbol,
      interval: params.interval,
      startTime: cursor,
      endTime,
    });
    if (chunk.length === 0) break;
    klines.push(...chunk);
    cursor = chunk[chunk.length - 1].closeTime + 1;
    if (chunk.length === 1 && cursor <= endTime) {
      cursor += span;
    }
  }

  return {
    symbol: params.symbol,
    interval: params.interval,
    candles: klines,
  };
}

import { BINANCE_REST_BASE, REST_KLINE_LIMIT } from '../config';
import { CandleInterval } from '../../domain/types';

export interface RestKline {
  openTime: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  closeTime: number;
}

const toKline = (row: (string | number)[]): RestKline => ({
  openTime: Number(row[0]),
  open: Number(row[1]),
  high: Number(row[2]),
  low: Number(row[3]),
  close: Number(row[4]),
  volume: Number(row[5]),
  closeTime: Number(row[6]),
});

export async function fetchKlines(params: {
  symbol: string;
  interval: CandleInterval;
  startTime?: number;
  endTime?: number;
  limit?: number;
}): Promise<RestKline[]> {
  const url = new URL(`${BINANCE_REST_BASE}/api/v3/klines`);
  url.searchParams.set('symbol', params.symbol);
  url.searchParams.set('interval', params.interval);
  if (params.startTime) url.searchParams.set('startTime', String(params.startTime));
  if (params.endTime) url.searchParams.set('endTime', String(params.endTime));
  url.searchParams.set('limit', String(params.limit ?? REST_KLINE_LIMIT));

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`Binance REST error ${res.status}`);
  }
  const data = (await res.json()) as (string | number)[][];
  return data.map(toKline);
}

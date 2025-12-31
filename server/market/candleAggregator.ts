import { Candle, buildEmptyCandle, intervalToMs } from './candles';
import { CandleInterval } from '../../domain/types';

export interface PriceTick {
  symbol: string;
  price: number;
  volume?: number;
  ts: number;
}

export interface KlineUpdate {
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

type CandleKey = string;

const makeKey = (symbol: string, interval: CandleInterval) => `${symbol}:${interval}`;

export class CandleAggregator {
  private latest = new Map<CandleKey, Candle>();

  applyTick(interval: CandleInterval, tick: PriceTick): Candle {
    const key = makeKey(tick.symbol, interval);
    const span = intervalToMs(interval);
    const startTime = Math.floor(tick.ts / span) * span;
    let candle = this.latest.get(key);
    if (!candle || candle.startTime !== startTime) {
      candle = buildEmptyCandle({
        symbol: tick.symbol,
        interval,
        startTime,
        price: tick.price,
      });
    }

    candle.high = Math.max(candle.high, tick.price);
    candle.low = Math.min(candle.low, tick.price);
    candle.close = tick.price;
    candle.volume += tick.volume ?? 0;
    candle.isFinal = false;

    this.latest.set(key, candle);
    return candle;
  }

  applyKline(update: KlineUpdate): Candle {
    const key = makeKey(update.symbol, update.interval);
    const candle: Candle = {
      symbol: update.symbol,
      interval: update.interval,
      open: update.open,
      high: update.high,
      low: update.low,
      close: update.close,
      volume: update.volume,
      startTime: update.startTime,
      endTime: update.endTime,
      isFinal: update.isFinal,
    };
    this.latest.set(key, candle);
    return candle;
  }

  getLatest(symbol: string, interval: CandleInterval): Candle | undefined {
    return this.latest.get(makeKey(symbol, interval));
  }
}

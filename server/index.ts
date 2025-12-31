import { BinanceWsClient } from './binance/wsClient';
import { buildStreamNames, StreamConfig } from './binance/streamManager';
import { BinanceCombinedStream, BinanceDepth, BinanceKline, BinanceTicker, BinanceTrade } from './binance/types';
import { RealtimeBus } from './realtime/bus';
import { CandleAggregator } from './market/candleAggregator';
import { backfillGap } from './market/gapBackfill';
import { DEFAULT_INTERVALS, DEFAULT_SYMBOLS, DEPTH_LEVELS, DEPTH_UPDATE_MS, WS_PORT } from './config';
import { CandleEvent, OrderBookEvent, TickerEvent, TradeEvent } from '../domain/events';
import { CandleInterval, InstrumentType, Side } from '../domain/types';
import { startGateway } from './realtime/gateway';
import { logError, logInfo } from './observability/logger';

const bus = new RealtimeBus();
const candles = new CandleAggregator();

const gateway = startGateway(bus, WS_PORT);
logInfo('ws_gateway_started', { port: gateway.port });

const streamConfigs: StreamConfig[] = DEFAULT_SYMBOLS.map((symbol) => ({
  symbol,
  types: ['ticker', 'trade', 'depth', 'kline'],
  intervals: DEFAULT_INTERVALS,
  depthLevels: DEPTH_LEVELS,
  depthUpdateMs: DEPTH_UPDATE_MS,
}));

const streams = buildStreamNames(streamConfigs);

const client = new BinanceWsClient((raw) => {
  if (!raw) return;
  const payload = JSON.parse(raw) as BinanceCombinedStream<
    BinanceTicker | BinanceTrade | BinanceDepth | BinanceKline
  >;
  if (!payload?.data) return;

  switch (payload.data.e) {
    case '24hrTicker': {
      const data = payload.data as BinanceTicker;
      const event: TickerEvent = {
        type: 'ticker.update',
        ts: data.E,
        payload: {
          symbol: data.s,
          instrument: 'CRYPTO' as InstrumentType,
          lastPrice: Number(data.c),
          markPrice: Number(data.c),
          change24h: Number(data.P),
          volume24h: Number(data.v),
        },
      };
      bus.publish(event);
      break;
    }
    case 'trade': {
      const data = payload.data as BinanceTrade;
      const side: Side = data.m ? 'SHORT' : 'LONG';
      const event: TradeEvent = {
        type: 'trade.update',
        ts: data.E,
        payload: {
          symbol: data.s,
          tradeId: String(data.t),
          price: Number(data.p),
          qty: Number(data.q),
          side,
        },
      };
      bus.publish(event);
      break;
    }
    case 'depthUpdate': {
      const data = payload.data as BinanceDepth;
      const event: OrderBookEvent = {
        type: 'orderbook.update',
        ts: data.E,
        payload: {
          symbol: data.s,
          bids: data.b.map(([price, qty]) => ({ price: Number(price), qty: Number(qty) })),
          asks: data.a.map(([price, qty]) => ({ price: Number(price), qty: Number(qty) })),
          updateId: data.u,
          action: 'update',
        },
      };
      bus.publish(event);
      break;
    }
    case 'kline': {
      const data = payload.data as BinanceKline;
      const interval = data.k.i as CandleInterval;
      const event: CandleEvent = {
        type: 'candle.update',
        ts: data.E,
        payload: {
          symbol: data.s,
          interval,
          open: Number(data.k.o),
          high: Number(data.k.h),
          low: Number(data.k.l),
          close: Number(data.k.c),
          volume: Number(data.k.v),
          startTime: data.k.t,
          endTime: data.k.T,
          isFinal: data.k.x,
        },
      };

      const latest = candles.getLatest(data.s, interval);
      if (latest && event.payload.startTime > latest.endTime + 1) {
        backfillGap({
          symbol: data.s,
          interval,
          lastEndTime: latest.endTime,
          nextStartTime: event.payload.startTime,
        }).then((result) => {
          if (!result) return;
          for (const candle of result.candles) {
            bus.publish({
              type: 'candle.update',
              ts: candle.closeTime,
              payload: {
                symbol: data.s,
                interval,
                open: candle.open,
                high: candle.high,
                low: candle.low,
                close: candle.close,
                volume: candle.volume,
                startTime: candle.openTime,
                endTime: candle.closeTime,
                isFinal: true,
              },
            });
          }
        }).catch((err) => {
          bus.publish({
            type: 'system.log',
            ts: Date.now(),
            payload: { message: `Backfill error: ${String(err)}` },
          });
        });
      }

      candles.applyKline(event.payload);
      bus.publish(event);
      break;
    }
    default:
      break;
  }
});

bus.onAny((event) => {
  if (event.type === 'system.log') {
    logError('system_error', { message: event.payload.message });
  }
});

client.connect(streams);

logInfo('binance_streams_connected', { streams: streams.length });

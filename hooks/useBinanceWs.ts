import { useCallback, useEffect, useRef, useState } from 'react';

export type BinanceStatus = 'connecting' | 'connected' | 'disconnected' | 'error';

export type BinanceEvent =
  | { channel: 'ticker'; payload: { lastPrice: number; change24h?: number; volume24h?: number } }
  | { channel: 'orderbook'; payload: { bids: { price: number; qty: number }[]; asks: { price: number; qty: number }[] } }
  | { channel: 'trade'; payload: { price: number; qty: number; side: 'LONG' | 'SHORT' } }
  | { channel: 'candle'; payload: { startTime: number; open: number; high: number; low: number; close: number } };

interface UseBinanceWsOptions {
  symbol: string;
  interval?: string;
  onEvent?: (event: BinanceEvent) => void;
  onError?: (err: { code: string; message: string }) => void;
  enabled?: boolean;
  autoReconnect?: boolean;
  reconnectBaseDelayMs?: number;
  reconnectMaxDelayMs?: number;
  errorCooldownMs?: number;
  baseUrl?: string;
  baseUrls?: string[];
}

const DEFAULT_WS_BASES = [
  'wss://stream.binance.com:443/stream',
  'wss://stream.binance.com:9443/stream',
  'wss://data-stream.binance.vision/stream',
];

const normalizeBase = (value: string) => {
  const trimmed = value.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (trimmed.includes('/stream') || trimmed.includes('/ws')) return trimmed;
  return `${trimmed}/stream`;
};

export const useBinanceWs = ({
  symbol,
  interval = '1m',
  onEvent,
  onError,
  enabled = true,
  autoReconnect = true,
  reconnectBaseDelayMs = 1000,
  reconnectMaxDelayMs = 15000,
  errorCooldownMs = 5000,
  baseUrl,
  baseUrls,
}: UseBinanceWsOptions) => {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectRef = useRef<number | null>(null);
  const backoffRef = useRef<number>(0);
  const lastErrorRef = useRef<{ code: string; ts: number } | null>(null);
  const onEventRef = useRef<UseBinanceWsOptions['onEvent']>(onEvent);
  const onErrorRef = useRef<UseBinanceWsOptions['onError']>(onError);
  const manualCloseRef = useRef(false);
  const openedRef = useRef(false);
  const endpointsRef = useRef<string[]>(DEFAULT_WS_BASES);
  const endpointIndexRef = useRef(0);
  const [status, setStatus] = useState<BinanceStatus>('connecting');

  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  useEffect(() => {
    const collected: string[] = [];
    const list = Array.isArray(baseUrls) ? baseUrls : [];
    const fromSingle =
      typeof baseUrl === 'string'
        ? baseUrl
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean)
        : [];
    for (const item of [...list, ...fromSingle, ...DEFAULT_WS_BASES]) {
      const normalized = normalizeBase(item);
      if (!normalized || collected.includes(normalized)) continue;
      collected.push(normalized);
    }
    endpointsRef.current = collected.length ? collected : DEFAULT_WS_BASES;
    endpointIndexRef.current = 0;
  }, [baseUrl, baseUrls]);

  useEffect(() => {
    endpointIndexRef.current = 0;
  }, [symbol, interval]);

  const connect = useCallback(() => {
    if (reconnectRef.current) {
      clearTimeout(reconnectRef.current);
      reconnectRef.current = null;
    }
    if (wsRef.current) {
      manualCloseRef.current = true;
      wsRef.current.close();
    }

    if (!enabled) {
      setStatus('disconnected');
      return;
    }

    setStatus('connecting');
    openedRef.current = false;
    const sym = symbol.toLowerCase();
    const streams = [
      `${sym}@ticker`,
      `${sym}@depth20@100ms`,
      `${sym}@trade`,
      `${sym}@kline_${interval}`,
    ];
    const endpoints = endpointsRef.current.length ? endpointsRef.current : DEFAULT_WS_BASES;
    const base = endpoints[endpointIndexRef.current % endpoints.length];
    const url = base.includes('?streams=') ? base : `${base}?streams=${streams.join('/')}`;
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      setStatus('connected');
      backoffRef.current = 0;
      openedRef.current = true;
    };

    ws.onmessage = (evt) => {
      let msg: any;
      try {
        msg = JSON.parse(evt.data);
      } catch {
        return;
      }
      const data = msg?.data ?? msg;
      if (!data) return;

      if (data.e === '24hrTicker') {
        onEventRef.current?.({
          channel: 'ticker',
          payload: {
            lastPrice: Number(data.c),
            change24h: Number(data.P),
            volume24h: Number(data.v),
          },
        });
        return;
      }

      if (data.e === 'trade') {
        onEventRef.current?.({
          channel: 'trade',
          payload: {
            price: Number(data.p),
            qty: Number(data.q),
            side: data.m ? 'SHORT' : 'LONG',
          },
        });
        return;
      }

      if (data.e === 'kline' && data.k) {
        onEventRef.current?.({
          channel: 'candle',
          payload: {
            startTime: Number(data.k.t),
            open: Number(data.k.o),
            high: Number(data.k.h),
            low: Number(data.k.l),
            close: Number(data.k.c),
          },
        });
        return;
      }

      const bids = data.b ?? data.bids;
      const asks = data.a ?? data.asks;
      if (Array.isArray(bids) && Array.isArray(asks)) {
        onEventRef.current?.({
          channel: 'orderbook',
          payload: {
            bids: bids.map(([price, qty]: [string, string]) => ({ price: Number(price), qty: Number(qty) })),
            asks: asks.map(([price, qty]: [string, string]) => ({ price: Number(price), qty: Number(qty) })),
          },
        });
      }
    };

    ws.onerror = () => {
      setStatus('error');
      const now = Date.now();
      const last = lastErrorRef.current;
      if (!last || last.code !== 'WS_ERROR' || now - last.ts > errorCooldownMs) {
        lastErrorRef.current = { code: 'WS_ERROR', ts: now };
        onErrorRef.current?.({ code: 'WS_ERROR', message: 'WebSocket error' });
      }
    };

    ws.onclose = () => {
      setStatus('disconnected');
      if (manualCloseRef.current) {
        manualCloseRef.current = false;
        return;
      }
      if (!autoReconnect || !enabled) return;
      if (!openedRef.current) {
        const endpoints = endpointsRef.current.length ? endpointsRef.current : DEFAULT_WS_BASES;
        endpointIndexRef.current = (endpointIndexRef.current + 1) % endpoints.length;
      }
      const next = backoffRef.current ? Math.min(backoffRef.current * 2, reconnectMaxDelayMs) : reconnectBaseDelayMs;
      backoffRef.current = next;
      if (reconnectRef.current) clearTimeout(reconnectRef.current);
      reconnectRef.current = window.setTimeout(() => {
        connect();
      }, next);
    };
  }, [autoReconnect, enabled, errorCooldownMs, interval, reconnectBaseDelayMs, reconnectMaxDelayMs, symbol]);

  useEffect(() => {
    connect();
    return () => {
      if (reconnectRef.current) clearTimeout(reconnectRef.current);
      manualCloseRef.current = true;
      wsRef.current?.close();
    };
  }, [connect]);

  return { status, reconnect: connect };
};

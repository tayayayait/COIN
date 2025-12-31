import { useCallback, useEffect, useRef, useState } from 'react';

export type BinanceMarketStatus = 'connecting' | 'connected' | 'disconnected' | 'error';

export interface BinanceMiniTicker {
  symbol: string;
  open: number;
  close: number;
  volume: number;
  quoteVolume: number;
}

interface UseBinanceMarketStreamOptions {
  onTickers?: (tickers: BinanceMiniTicker[]) => void;
  enabled?: boolean;
  autoReconnect?: boolean;
  reconnectBaseDelayMs?: number;
  reconnectMaxDelayMs?: number;
  errorCooldownMs?: number;
  baseUrl?: string;
  baseUrls?: string[];
}

const STREAM_NAME = '!miniTicker@arr';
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

const buildStreamUrl = (base: string) => {
  if (!base) return '';
  if (base.includes('?streams=')) return base;
  if (base.includes('/ws')) return `${base.replace(/\/+$/, '')}/${STREAM_NAME}`;
  return `${base}?streams=${STREAM_NAME}`;
};

export const useBinanceMarketStream = ({
  onTickers,
  enabled = true,
  autoReconnect = true,
  reconnectBaseDelayMs = 1000,
  reconnectMaxDelayMs = 15000,
  errorCooldownMs = 5000,
  baseUrl,
  baseUrls,
}: UseBinanceMarketStreamOptions) => {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectRef = useRef<number | null>(null);
  const backoffRef = useRef<number>(0);
  const lastErrorRef = useRef<{ code: string; ts: number } | null>(null);
  const onTickersRef = useRef<UseBinanceMarketStreamOptions['onTickers']>(onTickers);
  const manualCloseRef = useRef(false);
  const openedRef = useRef(false);
  const endpointsRef = useRef<string[]>(DEFAULT_WS_BASES);
  const endpointIndexRef = useRef(0);
  const [status, setStatus] = useState<BinanceMarketStatus>('connecting');

  useEffect(() => {
    onTickersRef.current = onTickers;
  }, [onTickers]);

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
    const endpoints = endpointsRef.current.length ? endpointsRef.current : DEFAULT_WS_BASES;
    const base = endpoints[endpointIndexRef.current % endpoints.length];
    const url = buildStreamUrl(base);
    if (!url) {
      setStatus('error');
      return;
    }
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
      const payload = Array.isArray(msg) ? msg : Array.isArray(msg?.data) ? msg.data : null;
      if (!payload) return;
      const tickers: BinanceMiniTicker[] = payload
        .map((item: any) => ({
          symbol: String(item.s ?? ''),
          open: Number(item.o),
          close: Number(item.c),
          volume: Number(item.v),
          quoteVolume: Number(item.q ?? item.Q ?? item.v),
        }))
        .filter((item: BinanceMiniTicker) => item.symbol && Number.isFinite(item.close));
      if (tickers.length) {
        onTickersRef.current?.(tickers);
      }
    };

    ws.onerror = () => {
      setStatus('error');
      const now = Date.now();
      const last = lastErrorRef.current;
      if (!last || last.code !== 'WS_ERROR' || now - last.ts > errorCooldownMs) {
        lastErrorRef.current = { code: 'WS_ERROR', ts: now };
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
  }, [autoReconnect, enabled, errorCooldownMs, reconnectBaseDelayMs, reconnectMaxDelayMs]);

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

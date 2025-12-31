import { useCallback, useEffect, useRef, useState } from 'react';

export type GatewayStatus = 'connecting' | 'connected' | 'disconnected' | 'error';

export type ChannelName =
  | 'ticker'
  | 'orderbook'
  | 'trade'
  | 'candle'
  | 'position'
  | 'ranking'
  | 'balance'
  | 'reward';

export interface ChannelRequest {
  name: ChannelName;
  symbol?: string;
  interval?: string;
  period?: 'DAILY' | 'WEEKLY' | 'MONTHLY';
}

export type GatewayEvent = {
  type: 'event';
  channel: ChannelName;
  symbol?: string;
  interval?: string;
  period?: 'DAILY' | 'WEEKLY' | 'MONTHLY';
  payload: unknown;
};

type GatewayMessage =
  | GatewayEvent
  | { type: 'subscribed' | 'unsubscribed'; channels: ChannelRequest[]; ts: number }
  | { type: 'pong'; ts: number }
  | { type: 'error'; code: string; message: string; ts: number };

interface UseGatewayOptions {
  url: string;
  channels: ChannelRequest[];
  onEvent?: (event: GatewayEvent) => void;
  onError?: (err: { code: string; message: string }) => void;
  autoReconnect?: boolean;
  reconnectBaseDelayMs?: number;
  reconnectMaxDelayMs?: number;
  errorCooldownMs?: number;
  enabled?: boolean;
}

export const useGateway = ({
  url,
  channels,
  onEvent,
  onError,
  autoReconnect = true,
  reconnectBaseDelayMs = 1000,
  reconnectMaxDelayMs = 15000,
  errorCooldownMs = 5000,
  enabled = true,
}: UseGatewayOptions) => {
  const wsRef = useRef<WebSocket | null>(null);
  const pingRef = useRef<number | null>(null);
  const reconnectRef = useRef<number | null>(null);
  const backoffRef = useRef<number>(0);
  const lastErrorRef = useRef<{ code: string; ts: number } | null>(null);
  const onEventRef = useRef<UseGatewayOptions['onEvent']>(onEvent);
  const onErrorRef = useRef<UseGatewayOptions['onError']>(onError);
  const manualCloseRef = useRef(false);
  const [status, setStatus] = useState<GatewayStatus>('connecting');
  const [lastError, setLastError] = useState<string | null>(null);

  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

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
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      setStatus('connected');
      setLastError(null);
      backoffRef.current = 0;
      ws.send(JSON.stringify({ type: 'subscribe', channels }));
      pingRef.current = window.setInterval(() => {
        ws.send(JSON.stringify({ type: 'ping', ts: Date.now() }));
      }, 20000);
    };

    ws.onmessage = (evt) => {
      let msg: GatewayMessage;
      try {
        msg = JSON.parse(evt.data) as GatewayMessage;
      } catch {
        return;
      }
      if (msg.type === 'event') onEventRef.current?.(msg);
      if (msg.type === 'error') {
        setLastError(msg.message);
        const now = Date.now();
        const last = lastErrorRef.current;
        const cooldown = errorCooldownMs;
        if (!last || last.code !== msg.code || now - last.ts > cooldown) {
          lastErrorRef.current = { code: msg.code, ts: now };
          onErrorRef.current?.({ code: msg.code, message: msg.message });
        }
      }
    };

    ws.onerror = () => {
      setStatus('error');
      setLastError('WebSocket error');
      const now = Date.now();
      const last = lastErrorRef.current;
      const cooldown = errorCooldownMs;
      if (!last || last.code !== 'WS_ERROR' || now - last.ts > cooldown) {
        lastErrorRef.current = { code: 'WS_ERROR', ts: now };
        onErrorRef.current?.({ code: 'WS_ERROR', message: 'WebSocket error' });
      }
    };

    ws.onclose = () => {
      setStatus('disconnected');
      if (pingRef.current) {
        clearInterval(pingRef.current);
        pingRef.current = null;
      }
      if (manualCloseRef.current) {
        manualCloseRef.current = false;
        return;
      }
      if (autoReconnect) {
        const next = backoffRef.current ? Math.min(backoffRef.current * 2, reconnectMaxDelayMs) : reconnectBaseDelayMs;
        backoffRef.current = next;
        if (reconnectRef.current) clearTimeout(reconnectRef.current);
        reconnectRef.current = window.setTimeout(() => {
          connect();
        }, next);
      }
    };
  }, [channels, url, autoReconnect, reconnectBaseDelayMs, reconnectMaxDelayMs, errorCooldownMs, enabled]);

  useEffect(() => {
    connect();
    return () => {
      if (pingRef.current) clearInterval(pingRef.current);
      if (reconnectRef.current) clearTimeout(reconnectRef.current);
      wsRef.current?.close();
    };
  }, [connect]);

  return { status, lastError, reconnect: connect };
};

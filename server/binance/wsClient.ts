import WebSocket from 'ws';
import {
  BINANCE_MAX_CONNECTION_AGE_MS,
  BINANCE_MAX_STREAMS,
  BINANCE_WS_BASE,
  HEARTBEAT_INTERVAL_MS,
  RECONNECT_MAX_DELAY_MS,
  RECONNECT_MIN_DELAY_MS,
} from '../config';

type MessageHandler = (data: string) => void;

export class BinanceWsClient {
  private ws: WebSocket | null = null;
  private streams: string[] = [];
  private reconnectTimer: NodeJS.Timeout | null = null;
  private heartbeatTimer: NodeJS.Timeout | null = null;
  private maxAgeTimer: NodeJS.Timeout | null = null;
  private backoff = RECONNECT_MIN_DELAY_MS;

  constructor(private onMessage: MessageHandler) {}

  connect(streams: string[]) {
    this.streams = streams;
    this.openSocket();
  }

  updateStreams(streams: string[]) {
    this.streams = streams;
    this.disconnect();
    if (this.streams.length > 0) {
      this.openSocket();
    }
  }

  disconnect() {
    this.clearTimers();
    this.ws?.close();
    this.ws = null;
  }

  private openSocket() {
    if (this.streams.length === 0) return;
    if (this.streams.length > BINANCE_MAX_STREAMS) {
      throw new Error(`Too many streams: ${this.streams.length}`);
    }
    const url = `${BINANCE_WS_BASE}?streams=${this.streams.join('/')}`;
    this.ws = new WebSocket(url);

    this.ws.on('open', () => {
      this.backoff = RECONNECT_MIN_DELAY_MS;
      this.startHeartbeat();
      this.startMaxAgeTimer();
    });

    this.ws.on('message', (data) => {
      this.onMessage(data.toString());
    });

    this.ws.on('ping', (data) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
      this.ws.pong(data);
    });

    this.ws.on('close', () => {
      this.reconnect();
    });

    this.ws.on('error', () => {
      this.reconnect();
    });
  }

  private startHeartbeat() {
    this.heartbeatTimer = setInterval(() => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
      this.ws.ping();
    }, HEARTBEAT_INTERVAL_MS);
  }

  private startMaxAgeTimer() {
    if (this.maxAgeTimer) clearTimeout(this.maxAgeTimer);
    this.maxAgeTimer = setTimeout(() => {
      this.reconnect();
    }, BINANCE_MAX_CONNECTION_AGE_MS);
  }

  private reconnect() {
    this.clearTimers();
    if (this.reconnectTimer) return;
    const delay = this.backoff;
    this.backoff = Math.min(this.backoff * 2, RECONNECT_MAX_DELAY_MS);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.openSocket();
    }, delay);
  }

  private clearTimers() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.maxAgeTimer) {
      clearTimeout(this.maxAgeTimer);
      this.maxAgeTimer = null;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }
}

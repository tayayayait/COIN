import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowUp, Wallet, PlugZap, AlertTriangle } from 'lucide-react';
import { Badge, Button, Card, Input, Modal, Tabs, clsx } from '../components/UI';
import { TradingViewChart } from '../components/TradingViewChart';
import { useGateway } from '../hooks/useGateway';
import { useBinanceWs } from '../hooks/useBinanceWs';
import { useToast } from '../components/Toast';
import { Position } from '../types';

type OrderBookLevel = { price: number; qty: number };
type TradeTick = { price: number; qty: number; side: 'buy' | 'sell'; ts: number };
type Candle = { time: number; open: number; high: number; low: number; close: number };

const MAX_CANDLES = 500;

const buildSeedCandles = (basePrice: number): Candle[] => {
  const now = Math.floor(Date.now() / 1000 / 60) * 60;
  const candles: Candle[] = [];
  let price = basePrice;
  for (let i = 60; i >= 0; i -= 1) {
    const open = price;
    const close = price * (1 + (Math.random() - 0.5) * 0.01);
    const high = Math.max(open, close) * (1 + Math.random() * 0.003);
    const low = Math.min(open, close) * (1 - Math.random() * 0.003);
    candles.push({
      time: now - i * 60,
      open,
      high,
      low,
      close,
    });
    price = close;
  }
  return candles;
};

const updateCandles = (prev: Candle[], next: Candle) => {
  const map = new Map<number, Candle>();
  for (const candle of prev) {
    map.set(candle.time, candle);
  }
  map.set(next.time, next);
  const sorted = Array.from(map.values()).sort((a, b) => a.time - b.time);
  return sorted.slice(-MAX_CANDLES);
};

export const TradeScreen: React.FC = () => {
  const [searchParams] = useSearchParams();
  const symbolLabel = searchParams.get('symbol') || 'BTC/USDT';
  const gatewaySymbol = symbolLabel.replace('/', '').toUpperCase();

  const { push } = useToast();

  const [price, setPrice] = useState(64245.5);
  const [side, setSide] = useState<'Long' | 'Short'>('Long');
  const [orderType, setOrderType] = useState('Market');
  const [qty, setQty] = useState('');
  const [leverage, setLeverage] = useState(10);
  const [positions, setPositions] = useState<Position[]>(() => [
    {
      id: '1',
      symbol: symbolLabel,
      side: 'Long',
      size: 0.5,
      entryPrice: 63800,
      markPrice: 64245,
      leverage: 10,
      pnl: 222.75,
      pnlPercent: 3.5,
      liqPrice: 58000,
    },
  ]);

  const [candles, setCandles] = useState<Candle[]>(() => buildSeedCandles(price));
  const [orderbook, setOrderbook] = useState<{ bids: OrderBookLevel[]; asks: OrderBookLevel[] }>({
    bids: [],
    asks: [],
  });
  const [trades, setTrades] = useState<TradeTick[]>([]);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const candleInterval = '1m';

  const wsModeRaw = (import.meta as any).env?.VITE_WS_MODE ?? 'binance';
  const wsMode = String(wsModeRaw).toLowerCase();
  const useBinance = wsMode === 'binance' || wsMode === 'direct';
  const binanceRestBase = (import.meta as any).env?.VITE_BINANCE_REST_BASE ?? 'https://api.binance.com';
  const binanceWsBase = (import.meta as any).env?.VITE_BINANCE_WS_BASE;

  const channels = useMemo(
    () => [
      { name: 'ticker', symbol: gatewaySymbol },
      { name: 'orderbook', symbol: gatewaySymbol },
      { name: 'trade', symbol: gatewaySymbol },
      { name: 'candle', symbol: gatewaySymbol, interval: candleInterval },
    ],
    [gatewaySymbol, candleInterval],
  );

  const wsUrl =
    (import.meta as any).env?.VITE_WS_URL ??
    `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.hostname}:4010`;

  const showError = (err: { code: string; message: string }) => {
    push({ title: '실시간 오류', description: err.message, variant: 'error' });
  };

  const applyTicker = (lastPrice?: number) => {
    if (typeof lastPrice === 'number' && Number.isFinite(lastPrice)) {
      setPrice(lastPrice);
    }
  };

  const applyOrderbook = (bids?: OrderBookLevel[], asks?: OrderBookLevel[]) => {
    if (bids && asks) setOrderbook({ bids, asks });
  };

  const applyTrade = (tradePrice?: number, tradeQty?: number, tradeSide?: string) => {
    if (typeof tradePrice !== 'number' || typeof tradeQty !== 'number') return;
    const normalized = (tradeSide ?? '').toUpperCase();
    const sideValue: TradeTick['side'] =
      normalized === 'LONG' || normalized === 'BUY' ? 'buy' : normalized === 'SHORT' || normalized === 'SELL' ? 'sell' : 'buy';
    setTrades((prev) =>
      [
        {
          price: tradePrice,
          qty: tradeQty,
          side: sideValue,
          ts: Date.now(),
        },
        ...prev,
      ].slice(0, 24),
    );
  };

  const applyCandle = (startTime?: number, open?: number, high?: number, low?: number, close?: number) => {
    if (
      typeof startTime !== 'number' ||
      typeof open !== 'number' ||
      typeof high !== 'number' ||
      typeof low !== 'number' ||
      typeof close !== 'number'
    )
      return;
    const next: Candle = {
      time: Math.floor(startTime / 1000),
      open,
      high,
      low,
      close,
    };
    setCandles((prev) => updateCandles(prev, next));
  };

  const gateway = useGateway({
    url: wsUrl,
    channels,
    enabled: !useBinance,
    onEvent: (event) => {
      if (event.type !== 'event') return;
      const payload = (event.payload as any)?.payload ?? (event.payload as any);
      switch (event.channel) {
        case 'ticker':
          applyTicker(payload?.lastPrice ? Number(payload.lastPrice) : undefined);
          break;
        case 'orderbook':
          applyOrderbook(payload?.bids, payload?.asks);
          break;
        case 'trade':
          applyTrade(
            payload?.price ? Number(payload.price) : undefined,
            payload?.qty ? Number(payload.qty) : undefined,
            payload?.side,
          );
          break;
        case 'candle':
          applyCandle(
            payload?.startTime ? Number(payload.startTime) : undefined,
            payload?.open ? Number(payload.open) : undefined,
            payload?.high ? Number(payload.high) : undefined,
            payload?.low ? Number(payload.low) : undefined,
            payload?.close ? Number(payload.close) : undefined,
          );
          break;
        default:
          break;
      }
    },
    onError: showError,
    autoReconnect: true,
  });

  const binance = useBinanceWs({
    symbol: gatewaySymbol,
    interval: candleInterval,
    enabled: useBinance,
    baseUrl: binanceWsBase,
    onEvent: (event) => {
      switch (event.channel) {
        case 'ticker':
          applyTicker(event.payload.lastPrice);
          break;
        case 'orderbook':
          applyOrderbook(event.payload.bids, event.payload.asks);
          break;
        case 'trade':
          applyTrade(event.payload.price, event.payload.qty, event.payload.side);
          break;
        case 'candle':
          applyCandle(
            event.payload.startTime,
            event.payload.open,
            event.payload.high,
            event.payload.low,
            event.payload.close,
          );
          break;
        default:
          break;
      }
    },
    onError: showError,
  });

  const streamStatus = useBinance ? binance.status : gateway.status;
  const reconnect = useBinance ? binance.reconnect : gateway.reconnect;

  useEffect(() => {
    if (!useBinance) return;
    let cancelled = false;

    const fetchKlines = async (baseUrl: string) => {
      const params = new URLSearchParams({
        symbol: gatewaySymbol,
        interval: candleInterval,
        limit: '500',
      });
      const res = await fetch(`${baseUrl}/api/v3/klines?${params.toString()}`);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const raw = await res.json();
      if (!Array.isArray(raw)) {
        throw new Error('Invalid kline payload');
      }
      return raw
        .map((row: any[]) => ({
          time: Math.floor(Number(row[0]) / 1000),
          open: Number(row[1]),
          high: Number(row[2]),
          low: Number(row[3]),
          close: Number(row[4]),
        }))
        .filter(
          (c: Candle) =>
            Number.isFinite(c.time) &&
            Number.isFinite(c.open) &&
            Number.isFinite(c.high) &&
            Number.isFinite(c.low) &&
            Number.isFinite(c.close),
        );
    };

    const loadHistory = async () => {
      const trimmedBase = String(binanceRestBase).replace(/\/+$/, '');
      const devFallbacks = (import.meta as any).env?.DEV ? ['/binance', '/binance-vision', '/binance-us'] : [];
      const candidates = [
        trimmedBase,
        ...devFallbacks,
        'https://data-api.binance.vision',
        'https://api.binance.com',
        'https://api.binance.us',
      ];
      const seen = new Set<string>();
      for (const base of candidates) {
        if (!base || seen.has(base)) continue;
        seen.add(base);
        try {
          const data = await fetchKlines(base);
          if (cancelled) return;
          if (data.length) {
            setCandles(data);
            return;
          }
        } catch {
          // try next base
        }
      }
      if (!cancelled) {
        push({
          title: '히스토리 로드 실패',
          description: 'Binance REST에서 캔들 데이터를 가져오지 못했습니다.',
          variant: 'error',
        });
      }
    };

    loadHistory();
    return () => {
      cancelled = true;
    };
  }, [useBinance, gatewaySymbol, candleInterval, binanceRestBase, push]);

  useEffect(() => {
    if (streamStatus === 'connected') return;
    const interval = setInterval(() => {
      const change = (Math.random() - 0.5) * 40;
      setPrice((p) => {
        const nextPrice = p + change;
        const time = Math.floor(Date.now() / 1000 / 60) * 60;
        setCandles((prev) =>
          updateCandles(prev, {
            time,
            open: prev[prev.length - 1]?.open ?? nextPrice,
            high: Math.max(nextPrice, prev[prev.length - 1]?.high ?? nextPrice),
            low: Math.min(nextPrice, prev[prev.length - 1]?.low ?? nextPrice),
            close: nextPrice,
          }),
        );
        return nextPrice;
      });
    }, 1500);
    return () => clearInterval(interval);
  }, [streamStatus]);

  useEffect(() => {
    setPositions((prev) =>
      prev.map((pos) => {
        const pnl = (price - pos.entryPrice) * (pos.side === 'Long' ? 1 : -1) * pos.size;
        return {
          ...pos,
          markPrice: price,
          pnl,
          pnlPercent: (pnl / (pos.entryPrice * pos.size)) * 100,
        };
      }),
    );
  }, [price]);

  const handleOrderSubmit = () => {
    setIsConfirmModalOpen(true);
  };

  const confirmOrder = () => {
    setIsConfirmModalOpen(false);
    setQty('');
    push({
      title: '주문 접수 완료',
      description: `${symbolLabel} ${side === 'Long' ? '매수' : '매도'} ${qty || 0}`,
      variant: 'success',
    });
  };

  const orderTypeLabels: Record<string, string> = useMemo(
    () => ({ Market: '시장가', Limit: '지정가', Stop: '스탑' }),
    [],
  );

  const connectionStatus = useMemo(() => {
    if (streamStatus === 'connected') return { label: '실시간 연결', color: 'text-success', icon: PlugZap };
    if (streamStatus === 'connecting') return { label: '연결 중', color: 'text-warning', icon: PlugZap };
    return { label: '연결 끊김', color: 'text-danger', icon: AlertTriangle };
  }, [streamStatus]);

  return (
    <div className="grid grid-cols-12 gap-4 min-h-[640px]">
      {/* LEFT COLUMN */}
      <div className="col-span-12 lg:col-span-3 flex flex-col gap-4">
        <Card padding="none" className="min-h-[260px] overflow-hidden">
          <div className="p-3 border-b border-outline font-semibold text-sm flex items-center justify-between">
            오더북 (Order Book)
            <span className="text-xs text-textSecondary">{orderbook.bids.length ? 'LIVE' : 'SIM'}</span>
          </div>
          <div className="flex flex-col h-full text-xs font-mono">
            <div className="flex justify-between text-textSecondary px-3 py-2 border-b border-outline">
              <span>가격</span>
              <span>수량</span>
            </div>
            <div className="flex-1 overflow-hidden relative">
              <div className="space-y-[1px] absolute top-0 w-full">
                {(orderbook.asks.length
                  ? orderbook.asks
                  : Array.from({ length: 8 }, (_, i) => ({ price: price + i * 5, qty: Math.random() * 2 })))
                  .reverse()
                  .map((ask, i) => (
                    <div key={`ask-${i}`} className="flex justify-between px-3 py-1 relative group hover:bg-surface2 cursor-pointer">
                      <span className="text-danger z-10">{Number(ask.price).toLocaleString()}</span>
                      <span className="text-textPrimary z-10 opacity-70">{Number(ask.qty).toFixed(4)}</span>
                      <div
                        className="absolute right-0 top-0 bottom-0 bg-danger/5 transition-all group-hover:bg-danger/10"
                        style={{ width: `${Math.random() * 60}%` }}
                      ></div>
                    </div>
                  ))}
              </div>
            </div>

            <div className="py-3 text-center text-lg font-bold text-success border-y border-outline bg-surface2/40 z-10 flex items-center justify-center gap-2">
              {price.toFixed(2)} <ArrowUp size={16} />
            </div>

            <div className="flex-1 overflow-hidden relative">
              <div className="space-y-[1px] absolute top-0 w-full pt-1">
                {(orderbook.bids.length
                  ? orderbook.bids
                  : Array.from({ length: 8 }, (_, i) => ({ price: price - i * 5, qty: Math.random() * 2 }))).map(
                  (bid, i) => (
                    <div key={`bid-${i}`} className="flex justify-between px-3 py-1 relative group hover:bg-surface2 cursor-pointer">
                      <span className="text-success z-10">{Number(bid.price).toLocaleString()}</span>
                      <span className="text-textPrimary z-10 opacity-70">{Number(bid.qty).toFixed(4)}</span>
                      <div
                        className="absolute right-0 top-0 bottom-0 bg-success/5 transition-all group-hover:bg-success/10"
                        style={{ width: `${Math.random() * 60}%` }}
                      ></div>
                    </div>
                  ),
                )}
              </div>
            </div>
          </div>
        </Card>

        <Card padding="none" className="min-h-[220px] overflow-hidden">
          <div className="p-3 border-b border-outline font-semibold text-sm">체결 내역</div>
          <div className="flex flex-col h-full text-xs font-mono">
            <div className="flex justify-between text-textSecondary px-3 py-2 border-b border-outline">
              <span>체결가</span>
              <span>수량</span>
            </div>
            <div className="flex-1 overflow-auto">
              {(trades.length
                ? trades
                : Array.from({ length: 12 }, () => ({
                    price: price + (Math.random() - 0.5) * 80,
                    qty: Math.random() * 1.5,
                    side: Math.random() > 0.5 ? 'buy' : 'sell',
                    ts: Date.now(),
                  }))).map((trade, idx) => (
                <div key={`trade-${idx}`} className="flex justify-between px-3 py-1 hover:bg-surface2/60">
                  <span className={trade.side === 'buy' ? 'text-success' : 'text-danger'}>{trade.price.toFixed(2)}</span>
                  <span className="text-textSecondary">{trade.qty.toFixed(4)}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* CENTER COLUMN */}
      <div className="col-span-12 lg:col-span-6 flex flex-col gap-4">
        <Card padding="S" className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold font-display">{symbolLabel}</h1>
            <Badge variant="neutral">Perpetual</Badge>
            <span className={clsx('text-xs flex items-center gap-1', connectionStatus.color)}>
              <connectionStatus.icon size={14} />
              {connectionStatus.label}
            </span>
          </div>
          <div className="flex items-center gap-6 text-sm">
            <div className="flex flex-col">
              <span className="text-textSecondary text-xs">시장 평균가</span>
              <span className="font-mono font-semibold text-success">
                ${price.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-textSecondary text-xs">24시간 변동</span>
              <span className="text-success font-medium">+2.45%</span>
            </div>
            <div className="flex flex-col hidden sm:flex">
              <span className="text-textSecondary text-xs">펀딩비 / 8h</span>
              <span className="text-warning font-mono">0.0100%</span>
            </div>
          </div>
        </Card>

        <Card className="flex-1 min-h-[360px] relative p-0 overflow-hidden bg-surface1">
          <TradingViewChart data={candles} />
        </Card>

        <div className="min-h-[240px] bg-surface1 border border-outline rounded-[10px] flex flex-col">
          <Tabs
            className="px-2"
            activeTab="positions"
            items={[
              { key: 'positions', label: '포지션 (1)' },
              { key: 'orders', label: '미체결 주문 (0)' },
              { key: 'history', label: '주문 내역' },
            ]}
            onChange={() => {}}
          />
          <div className="flex-1 overflow-auto p-0">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="text-textSecondary text-xs bg-surface2/70 sticky top-0">
                <tr>
                  <th className="p-3 pl-4">종목</th>
                  <th className="p-3 text-right">사이즈</th>
                  <th className="p-3 text-right">진입가</th>
                  <th className="p-3 text-right">시장가</th>
                  <th className="p-3 text-right">청산가</th>
                  <th className="p-3 text-right">손익 (ROE%)</th>
                  <th className="p-3 text-right pr-4">관리</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline/50">
                {positions.map((pos) => (
                  <tr key={pos.id} className="hover:bg-surface2/30">
                    <td className="p-3 pl-4">
                      <div className="flex items-center gap-2">
                        <span className={clsx('w-1 h-4 rounded-full', pos.side === 'Long' ? 'bg-success' : 'bg-danger')}></span>
                        <span className="font-bold">{pos.symbol}</span>
                        <Badge variant="neutral" className="text-[10px] bg-outline/60">
                          {pos.leverage}x
                        </Badge>
                      </div>
                    </td>
                    <td className="p-3 text-right font-mono text-success">{pos.size}</td>
                    <td className="p-3 text-right font-mono text-textSecondary">{pos.entryPrice.toLocaleString()}</td>
                    <td className="p-3 text-right font-mono">{price.toLocaleString(undefined, { maximumFractionDigits: 0 })}</td>
                    <td className="p-3 text-right font-mono text-warning">{pos.liqPrice.toLocaleString()}</td>
                    <td className="p-3 text-right">
                      <div className="text-success font-medium font-mono">+{pos.pnl.toFixed(2)}</div>
                      <div className="text-success text-xs font-mono">+{pos.pnlPercent.toFixed(2)}%</div>
                    </td>
                    <td className="p-3 text-right pr-4">
                      <Button variant="secondary" size="S" className="h-8 text-xs">
                        종료
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* RIGHT COLUMN */}
      <div className="col-span-12 lg:col-span-3 flex flex-col gap-4">
        <Card className="flex flex-col gap-5 sticky top-4">
          <div className="flex items-center justify-between text-xs text-textSecondary">
            <span>실시간 상태</span>
            <span className={clsx('font-medium', connectionStatus.color)}>{connectionStatus.label}</span>
          </div>
          <Button variant="ghost" size="S" onClick={reconnect} className="self-start text-xs">
            재연결
          </Button>

          <div className="flex bg-surface2 rounded-xl p-1 gap-1">
            <button
              onClick={() => setSide('Long')}
              className={clsx(
                'flex-1 py-2 text-sm font-bold rounded-lg transition-all',
                side === 'Long' ? 'bg-success text-white shadow-md' : 'text-textSecondary hover:text-textPrimary',
              )}
            >
              매수 / 롱
            </button>
            <button
              onClick={() => setSide('Short')}
              className={clsx(
                'flex-1 py-2 text-sm font-bold rounded-lg transition-all',
                side === 'Short' ? 'bg-danger text-white shadow-md' : 'text-textSecondary hover:text-textPrimary',
              )}
            >
              매도 / 숏
            </button>
          </div>

          <div className="flex gap-2 border-b border-outline/50 pb-2">
            {['Market', 'Limit', 'Stop'].map((t) => (
              <button
                key={t}
                onClick={() => setOrderType(t)}
                className={clsx(
                  'text-xs font-medium px-3 py-1.5 rounded-full border transition-all',
                  orderType === t ? 'border-primary text-primary bg-primary/10' : 'border-transparent text-textSecondary hover:bg-surface2',
                )}
              >
                {orderTypeLabels[t]}
              </button>
            ))}
          </div>

          <div className="space-y-4">
            {orderType !== 'Market' && <Input label="가격 (USD)" placeholder={price.toFixed(2)} type="number" />}
            <Input
              label="주문 금액 (USD)"
              placeholder="0.00"
              type="number"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
            />

            <div className="space-y-3 pt-2">
              <div className="flex justify-between text-xs text-textSecondary">
                <span>레버리지</span>
                <span className="text-textPrimary font-mono font-bold text-sm">{leverage}x</span>
              </div>
              <input
                type="range"
                min="1"
                max="50"
                value={leverage}
                onChange={(e) => setLeverage(Number(e.target.value))}
                className="w-full accent-primary h-1.5 bg-surface2 rounded-lg appearance-none cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-textSecondary px-1">
                <span>1x</span>
                <span>10x</span>
                <span>25x</span>
                <span>50x</span>
              </div>
            </div>

            <div className="space-y-2 pt-4 border-t border-outline/50">
              <div className="flex justify-between text-xs">
                <span className="text-textSecondary">필요 증거금</span>
                <span className="text-textPrimary font-mono font-medium">
                  {qty ? `$${(Number(qty) / leverage).toFixed(2)}` : '--'}
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-textSecondary">가용 증거금</span>
                <span className="text-textPrimary font-mono flex items-center gap-1">
                  <Wallet size={12} /> $5,000.00
                </span>
              </div>
            </div>
          </div>

          <Button
            variant={side === 'Long' ? 'success' : 'danger'}
            size="L"
            className="w-full shadow-lg text-lg font-bold mt-2"
            onClick={handleOrderSubmit}
            disabled={!qty}
          >
            {side === 'Long' ? '매수 / 롱' : '매도 / 숏'}
          </Button>
        </Card>
      </div>

      <Modal isOpen={isConfirmModalOpen} onClose={() => setIsConfirmModalOpen(false)} title="주문 확인">
        <div className="space-y-5">
          <div className="p-5 bg-surface2 rounded-xl border border-outline flex flex-col gap-3">
            <div className="flex justify-between items-center">
              <span className="text-textSecondary text-sm">주문 형태</span>
              <span
                className={clsx(
                  'font-bold px-2 py-0.5 rounded text-sm',
                  side === 'Long' ? 'bg-success/20 text-success' : 'bg-danger/20 text-danger',
                )}
              >
                {orderTypeLabels[orderType]} {side === 'Long' ? '매수' : '매도'}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-textSecondary text-sm">주문 금액</span>
              <span className="font-bold font-mono text-lg">{qty || 0} USD</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-textSecondary text-sm">레버리지</span>
              <span className="font-bold text-textPrimary">{leverage}x</span>
            </div>
            <div className="flex justify-between items-center border-t border-outline/50 pt-3 mt-1">
              <span className="text-textSecondary text-sm">예상 진입가</span>
              <span className="font-mono text-textPrimary">{price.toFixed(2)}</span>
            </div>
          </div>
          <p className="text-xs text-textSecondary text-center">현재 잔고에는 영향이 없는 모의 주문입니다.</p>
          <div className="flex gap-3 mt-4">
            <Button variant="secondary" onClick={() => setIsConfirmModalOpen(false)} className="flex-1">
              취소
            </Button>
            <Button variant={side === 'Long' ? 'success' : 'danger'} onClick={confirmOrder} className="flex-1 font-bold">
              확인
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

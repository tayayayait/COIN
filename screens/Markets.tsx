import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Star, ArrowUp, ArrowDown } from 'lucide-react';
import { Input, Button, Card, clsx } from '../components/UI';
import { Market } from '../types';
import { useBinanceMarketStream } from '../hooks/useBinanceMarketStream';

const CRYPTO_MARKETS: Market[] = [
  { symbol: 'BTC/USDT', name: '비트코인', price: 0, change24h: 0, volume: 0, type: 'CRYPTO', isFavorite: true },
  { symbol: 'ETH/USDT', name: '이더리움', price: 0, change24h: 0, volume: 0, type: 'CRYPTO', isFavorite: false },
  { symbol: 'SOL/USDT', name: '솔라나', price: 0, change24h: 0, volume: 0, type: 'CRYPTO', isFavorite: false },
  { symbol: 'BNB/USDT', name: '바이낸스코인', price: 0, change24h: 0, volume: 0, type: 'CRYPTO', isFavorite: false },
  { symbol: 'XRP/USDT', name: '리플', price: 0, change24h: 0, volume: 0, type: 'CRYPTO', isFavorite: false },
  { symbol: 'ADA/USDT', name: '에이다', price: 0, change24h: 0, volume: 0, type: 'CRYPTO', isFavorite: false },
];

const US_MARKETS: Market[] = [
  { symbol: 'AAPL', name: '애플', price: 178.35, change24h: 0.45, volume: 55000000, type: 'US', isFavorite: true },
  { symbol: 'NVDA', name: '엔비디아', price: 890.12, change24h: 3.2, volume: 120000000, type: 'US', isFavorite: true },
  { symbol: 'TSLA', name: '테슬라', price: 165.4, change24h: -2.5, volume: 75000000, type: 'US', isFavorite: false },
  { symbol: 'SPY', name: 'S&P 500 ETF', price: 512.3, change24h: 0.15, volume: 300000000, type: 'US', isFavorite: false },
];

const COIN_NAME_MAP: Record<string, string> = {
  BTC: '비트코인',
  ETH: '이더리움',
  SOL: '솔라나',
  BNB: '바이낸스코인',
  XRP: '리플',
  ADA: '에이다',
  DOGE: '도지코인',
  DOT: '폴카닷',
  MATIC: '폴리곤',
  AVAX: '아발란체',
  LINK: '체인링크',
  LTC: '라이트코인',
  BCH: '비트코인캐시',
  TRX: '트론',
  SHIB: '시바이누',
  UNI: '유니스왑',
};

type ExchangeSymbol = {
  symbol: string;
  baseAsset: string;
  quoteAsset: string;
  status: string;
};

const toBinanceSymbol = (symbol: string) => symbol.replace('/', '').toUpperCase();
const normalize = (value: string) => value.replace(/\s+/g, '').toLowerCase();

const EXCHANGE_INFO_TTL_MS = 10 * 60 * 1000;
let exchangeInfoCache: { ts: number; data: ExchangeSymbol[]; base: string } | null = null;

const getRestBases = (base: string) => {
  const bases = [
    base,
    ...(import.meta as any).env?.DEV ? ['/binance', '/binance-vision', '/binance-us'] : [],
    'https://data-api.binance.vision',
    'https://api.binance.com',
    'https://api.binance.us',
  ];
  return Array.from(new Set(bases.map((item) => String(item || '').replace(/\/+$/, '')).filter(Boolean)));
};

const fetchExchangeInfo = async (base: string, signal: AbortSignal) => {
  const res = await fetch(`${base}/api/v3/exchangeInfo`, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const raw = await res.json();
  const symbols = Array.isArray(raw?.symbols) ? raw.symbols : [];
  return symbols
    .map((item: any) => ({
      symbol: String(item.symbol ?? ''),
      baseAsset: String(item.baseAsset ?? ''),
      quoteAsset: String(item.quoteAsset ?? ''),
      status: String(item.status ?? ''),
    }))
    .filter((item: ExchangeSymbol) => item.symbol && item.baseAsset && item.quoteAsset);
};

const getExchangeInfo = async (bases: string[], signal: AbortSignal) => {
  if (exchangeInfoCache && Date.now() - exchangeInfoCache.ts < EXCHANGE_INFO_TTL_MS) {
    return exchangeInfoCache;
  }
  for (const base of bases) {
    try {
      const data = await fetchExchangeInfo(base, signal);
      exchangeInfoCache = { ts: Date.now(), data, base };
      return exchangeInfoCache;
    } catch {
      // try next base
    }
  }
  throw new Error('EXCHANGE_INFO_FAILED');
};

const fetchTickers = async (base: string, symbols: string[], signal: AbortSignal) => {
  if (!symbols.length) return [];
  const url = new URL(`${base}/api/v3/ticker/24hr`);
  url.searchParams.set('symbols', JSON.stringify(symbols));
  const res = await fetch(url.toString(), { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const raw = await res.json();
  return Array.isArray(raw) ? raw : [];
};

const buildCryptoMarket = (baseAsset: string, quoteAsset: string, isFavorite: boolean): Market => ({
  symbol: `${baseAsset}/${quoteAsset}`,
  name: COIN_NAME_MAP[baseAsset] ?? baseAsset,
  price: 0,
  change24h: 0,
  volume: 0,
  type: 'CRYPTO',
  isFavorite,
});

export const MarketsScreen: React.FC = () => {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<'ALL' | 'CRYPTO' | 'US'>('ALL');
  const [markets, setMarkets] = useState<Market[]>(() => [...CRYPTO_MARKETS, ...US_MARKETS]);
  const [searchResults, setSearchResults] = useState<Market[] | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const binanceRestBase = (import.meta as any).env?.VITE_BINANCE_REST_BASE ?? 'https://api.binance.com';
  const binanceWsBase = (import.meta as any).env?.VITE_BINANCE_WS_BASE;
  const lastQueryRef = useRef('');

  const applyTickerUpdates = useCallback((updates: { symbol: string; open: number; close: number; quoteVolume: number; changePercent?: number }[]) => {
    if (!updates.length) return;
    const map = new Map<string, { open: number; close: number; quoteVolume: number; changePercent?: number }>();
    for (const update of updates) {
      map.set(update.symbol.toUpperCase(), update);
    }
    setMarkets((prev) =>
      prev.map((market) => {
        if (market.type !== 'CRYPTO') return market;
        const key = toBinanceSymbol(market.symbol);
        const data = map.get(key);
        if (!data || !Number.isFinite(data.close)) return market;
        const open = Number.isFinite(data.open) ? data.open : market.price;
        const close = data.close;
        const change24h = Number.isFinite(data.changePercent)
          ? Number(data.changePercent)
          : open
          ? ((close - open) / open) * 100
          : market.change24h;
        const volume = Number.isFinite(data.quoteVolume) ? data.quoteVolume : market.volume;
        return {
          ...market,
          price: close,
          change24h,
          volume,
        };
      }),
    );
    setSearchResults((prev) => {
      if (!prev) return prev;
      return prev.map((market) => {
        const key = toBinanceSymbol(market.symbol);
        const data = map.get(key);
        if (!data || !Number.isFinite(data.close)) return market;
        const open = Number.isFinite(data.open) ? data.open : market.price;
        const close = data.close;
        const change24h = Number.isFinite(data.changePercent)
          ? Number(data.changePercent)
          : open
          ? ((close - open) / open) * 100
          : market.change24h;
        const volume = Number.isFinite(data.quoteVolume) ? data.quoteVolume : market.volume;
        return {
          ...market,
          price: close,
          change24h,
          volume,
        };
      });
    });
  }, []);

  useBinanceMarketStream({
    enabled: true,
    baseUrl: binanceWsBase,
    onTickers: (tickers) => applyTickerUpdates(tickers),
  });

  useEffect(() => {
    const term = searchTerm.trim();
    if (!term || activeTab === 'US') {
      setSearchResults(null);
      setIsSearching(false);
      return;
    }

    const normalized = term.toLowerCase();
    lastQueryRef.current = normalized;
    setIsSearching(true);

    const controller = new AbortController();
    const handler = window.setTimeout(async () => {
      try {
        const bases = getRestBases(binanceRestBase);
        const { data: symbols, base } = await getExchangeInfo(bases, controller.signal);
        if (lastQueryRef.current !== normalized) return;

        const query = normalize(term);
        const filtered = symbols.filter((item) => item.status === 'TRADING' && item.quoteAsset === 'USDT');
        const matched = filtered.filter((item) => {
          const symbolNormalized = normalize(item.symbol);
          const displaySymbol = normalize(`${item.baseAsset}/${item.quoteAsset}`);
          const baseAsset = normalize(item.baseAsset);
          const name = normalize(COIN_NAME_MAP[item.baseAsset] ?? item.baseAsset);
          return (
            symbolNormalized.includes(query) ||
            displaySymbol.includes(query) ||
            baseAsset.includes(query) ||
            name.includes(query)
          );
        });

        const sliced = matched.slice(0, 50);
        const symbolList = sliced.map((item) => item.symbol);
        let tickers: any[] = [];
        for (const tickerBase of bases) {
          try {
            tickers = await fetchTickers(tickerBase, symbolList, controller.signal);
            if (tickers.length) break;
          } catch {
            // try next base
          }
        }
        const tickerMap = new Map(
          tickers.map((item) => [
            String(item.symbol ?? ''),
            {
              price: Number(item.lastPrice ?? item.c),
              change24h: Number(item.priceChangePercent ?? item.P),
              volume: Number(item.quoteVolume ?? item.q ?? item.v),
            },
          ]),
        );
        const results = sliced.map((item) => {
          const ticker = tickerMap.get(item.symbol) ?? {};
          const market = buildCryptoMarket(item.baseAsset, item.quoteAsset, false);
          return {
            ...market,
            price: Number.isFinite(ticker.price) ? ticker.price : 0,
            change24h: Number.isFinite(ticker.change24h) ? ticker.change24h : 0,
            volume: Number.isFinite(ticker.volume) ? ticker.volume : 0,
          };
        });
        if (lastQueryRef.current !== normalized) return;
        setSearchResults(results);
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        if (lastQueryRef.current === normalized) {
          setSearchResults([]);
        }
      } finally {
        if (lastQueryRef.current === normalized) {
          setIsSearching(false);
        }
      }
    }, 300);

    return () => {
      controller.abort();
      clearTimeout(handler);
    };
  }, [activeTab, binanceRestBase, searchTerm]);

  const filteredMarkets = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) {
      return markets.filter((m) => activeTab === 'ALL' || m.type === activeTab);
    }
    if (activeTab === 'US') {
      return markets.filter(
        (m) =>
          m.type === 'US' &&
          (m.symbol.toLowerCase().includes(term) || m.name.toLowerCase().includes(term) || m.symbol.replace('/', '').toLowerCase().includes(term)),
      );
    }
    const cryptoResults = searchResults ?? [];
    const usMatches =
      activeTab === 'ALL'
        ? markets.filter(
            (m) =>
              m.type === 'US' &&
              (m.symbol.toLowerCase().includes(term) || m.name.toLowerCase().includes(term) || m.symbol.replace('/', '').toLowerCase().includes(term)),
          )
        : [];
    return [...cryptoResults, ...usMatches];
  }, [activeTab, markets, searchResults, searchTerm]);

  const toggleFav = (e: React.MouseEvent, symbol: string) => {
    e.stopPropagation();
    setMarkets((prev) => prev.map((m) => (m.symbol === symbol ? { ...m, isFavorite: !m.isFavorite } : m)));
    setSearchResults((prev) => (prev ? prev.map((m) => (m.symbol === symbol ? { ...m, isFavorite: !m.isFavorite } : m)) : prev));
  };

  const getTabLabel = (tab: string) => {
    switch (tab) {
      case 'ALL':
        return '전체';
      case 'CRYPTO':
        return '암호화폐';
      case 'US':
        return '미국주식';
      default:
        return tab;
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col md:flex-row gap-4 justify-between items-start md:items-center">
        <div className="w-full md:w-80">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-textSecondary h-4 w-4" />
            <Input
              placeholder="종목 이름 또는 심볼 검색"
              className="pl-10"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
        <div className="flex gap-2">
          {(['ALL', 'CRYPTO', 'US'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={clsx(
                'px-4 py-2 rounded-lg text-sm font-medium transition-colors',
                activeTab === tab ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'bg-surface2 text-textSecondary hover:bg-outline hover:text-textPrimary',
              )}
            >
              {getTabLabel(tab)}
            </button>
          ))}
        </div>
      </div>

      <Card padding="none" className="overflow-hidden border-none ring-1 ring-outline">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface2 text-xs text-textSecondary font-medium">
              <tr>
                <th className="p-4 w-12 text-center"></th>
                <th className="p-4 min-w-[140px]">종목</th>
                <th className="p-4 text-right min-w-[120px]">현재가</th>
                <th className="p-4 text-right min-w-[100px]">24시간</th>
                <th className="p-4 text-right hidden sm:table-cell">거래량</th>
                <th className="p-4 text-right">주문</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline/50 text-sm">
              {filteredMarkets.map((market) => (
                <tr
                  key={market.symbol}
                  onClick={() => navigate(`/trade?symbol=${market.symbol}`)}
                  className="hover:bg-surface2/40 cursor-pointer transition-colors group"
                >
                  <td className="p-4 text-center">
                    <button
                      onClick={(e) => toggleFav(e, market.symbol)}
                      className={clsx('transition-colors', market.isFavorite ? 'text-warning' : 'text-textSecondary/30 hover:text-textSecondary')}
                    >
                      <Star size={16} fill={market.isFavorite ? 'currentColor' : 'none'} />
                    </button>
                  </td>
                  <td className="p-4">
                    <div className="font-bold text-textPrimary tracking-tight">{market.symbol}</div>
                    <div className="text-xs text-textSecondary mt-0.5">{market.name}</div>
                  </td>
                  <td className="p-4 text-right font-mono font-medium text-textPrimary text-base">
                    ${market.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="p-4 text-right">
                    <span
                      className={clsx(
                        'inline-flex items-center gap-1 font-medium px-2 py-1 rounded text-xs',
                        market.change24h >= 0 ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger',
                      )}
                    >
                      {market.change24h >= 0 ? <ArrowUp size={10} /> : <ArrowDown size={10} />}
                      {Math.abs(market.change24h).toFixed(2)}%
                    </span>
                  </td>
                  <td className="p-4 text-right text-textSecondary hidden sm:table-cell font-mono">
                    ${(market.volume / 1000000).toFixed(1)}M
                  </td>
                  <td className="p-4 text-right">
                    <Button variant="ghost" size="S" className="text-primary hover:bg-primary/10">
                      거래하기
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredMarkets.length === 0 && (
            <div className="p-12 text-center text-textSecondary flex flex-col items-center">
              <Search className="w-8 h-8 opacity-20 mb-3" />
              <span>"{searchTerm}"에 대한 검색 결과가 없습니다.</span>
              {isSearching && <span className="text-xs text-textSecondary mt-2">Binance에서 검색 중...</span>}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
};

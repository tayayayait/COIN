import { BINANCE_REST_BASE } from '../config';

type ExchangeSymbol = {
  symbol: string;
  baseAsset: string;
  quoteAsset: string;
  status: string;
};

type SearchResult = {
  symbol: string;
  name: string;
  price: number;
  change24h: number;
  volume: number;
  type: 'CRYPTO';
  isFavorite: boolean;
  baseAsset: string;
  quoteAsset: string;
};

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

const CACHE_TTL_MS = 10 * 60 * 1000;
let cache: { ts: number; symbols: ExchangeSymbol[]; base: string } | null = null;

const normalize = (value: string) => value.replace(/\s+/g, '').toLowerCase();

const getRestBases = () => {
  const bases = [
    process.env.BINANCE_REST_BASE ?? BINANCE_REST_BASE,
    'https://data-api.binance.vision',
    'https://api.binance.com',
    'https://api.binance.us',
  ];
  return Array.from(new Set(bases.map((base) => base.replace(/\/+$/, '')).filter(Boolean)));
};

const fetchExchangeInfo = async (baseUrl: string) => {
  const res = await fetch(`${baseUrl}/api/v3/exchangeInfo`);
  if (!res.ok) throw new Error(`Binance exchangeInfo ${res.status}`);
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

const fetchTicker24h = async (baseUrl: string, symbols: string[]) => {
  if (!symbols.length) return [];
  const url = new URL(`${baseUrl}/api/v3/ticker/24hr`);
  url.searchParams.set('symbols', JSON.stringify(symbols));
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`Binance ticker ${res.status}`);
  const raw = await res.json();
  if (!Array.isArray(raw)) return [];
  return raw;
};

const getExchangeSymbols = async (): Promise<{ symbols: ExchangeSymbol[]; base: string }> => {
  if (cache && Date.now() - cache.ts < CACHE_TTL_MS) {
    return { symbols: cache.symbols, base: cache.base };
  }
  const bases = getRestBases();
  for (const base of bases) {
    try {
      const symbols = await fetchExchangeInfo(base);
      cache = { ts: Date.now(), symbols, base };
      return { symbols, base };
    } catch {
      // try next base
    }
  }
  throw new Error('BINANCE_EXCHANGE_INFO_FAILED');
};

export async function searchMarkets(params: {
  query: string;
  quoteAsset?: string;
  limit?: number;
}): Promise<SearchResult[]> {
  const query = normalize(params.query);
  if (!query) return [];
  const quote = (params.quoteAsset ?? 'USDT').toUpperCase();
  const limit = Math.min(Math.max(params.limit ?? 50, 1), 100);

  const { symbols, base } = await getExchangeSymbols();
  const filtered = symbols.filter((item) => item.quoteAsset === quote && item.status === 'TRADING');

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

  const sliced = matched.slice(0, limit);
  const symbolList = sliced.map((item) => item.symbol);
  let tickers: any[] = [];
  try {
    tickers = await fetchTicker24h(base, symbolList);
  } catch {
    tickers = [];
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

  return sliced.map((item) => {
    const ticker = tickerMap.get(item.symbol) ?? {};
    const displaySymbol = `${item.baseAsset}/${item.quoteAsset}`;
    return {
      symbol: displaySymbol,
      name: COIN_NAME_MAP[item.baseAsset] ?? item.baseAsset,
      price: Number.isFinite(ticker.price) ? ticker.price : 0,
      change24h: Number.isFinite(ticker.change24h) ? ticker.change24h : 0,
      volume: Number.isFinite(ticker.volume) ? ticker.volume : 0,
      type: 'CRYPTO' as const,
      isFavorite: false,
      baseAsset: item.baseAsset,
      quoteAsset: item.quoteAsset,
    };
  });
}

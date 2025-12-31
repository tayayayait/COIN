import { describe, expect, it } from 'vitest';
import { MatchingEngine } from './engine';
import { AccountState } from './types';

const makeAccount = (overrides: Partial<AccountState> = {}): AccountState => ({
  id: 'acc-1',
  userId: 'user-1',
  instrumentType: 'CRYPTO',
  currency: 'USDT',
  marginMode: 'ISOLATED',
  leverageMax: 50,
  equity: 10000,
  availableMargin: 10000,
  unrealizedPnl: 0,
  realizedPnl: 0,
  ...overrides,
});

describe('MatchingEngine', () => {
  it('fills market order and opens position', () => {
    const engine = new MatchingEngine();
    const account = makeAccount();
    engine.registerAccount(account);

    const result = engine.placeOrder(
      {
        userId: 'user-1',
        accountId: account.id,
        symbol: 'BTCUSDT',
        instrumentType: 'CRYPTO',
        side: 'LONG',
        type: 'MARKET',
        qty: 10,
        leverage: 10,
        marginMode: 'ISOLATED',
      },
      100,
    );

    expect(result.order.status).toBe('FILLED');
    expect(result.position?.status).toBe('OPEN');
    expect(result.position?.size).toBe(10);
    expect(result.account?.availableMargin ?? 0).toBeLessThan(10000);
  });

  it('handles limit order match on price update', () => {
    const engine = new MatchingEngine();
    const account = makeAccount();
    engine.registerAccount(account);

    const order = engine.placeOrder(
      {
        userId: 'user-1',
        accountId: account.id,
        symbol: 'ETHUSDT',
        instrumentType: 'CRYPTO',
        side: 'LONG',
        type: 'LIMIT',
        qty: 5,
        price: 90,
        leverage: 5,
        marginMode: 'ISOLATED',
      },
      100,
    );

    expect(order.order.status).toBe('NEW');
    const update = engine.onPriceUpdate('ETHUSDT', 90);
    expect(update.orders.length).toBe(1);
    expect(update.orders[0].status).toBe('FILLED');
  });

  it('liquidates position when price crosses liq', () => {
    const engine = new MatchingEngine();
    const account = makeAccount();
    engine.registerAccount(account);

    const open = engine.placeOrder(
      {
        userId: 'user-1',
        accountId: account.id,
        symbol: 'BTCUSDT',
        instrumentType: 'CRYPTO',
        side: 'LONG',
        type: 'MARKET',
        qty: 10,
        leverage: 10,
        marginMode: 'ISOLATED',
      },
      100,
    );

    const liqPrice = open.position?.liqPrice ?? 0;
    const update = engine.onPriceUpdate('BTCUSDT', liqPrice);
    expect(update.positions.some((p) => p.status === 'LIQUIDATED')).toBe(true);
  });
});

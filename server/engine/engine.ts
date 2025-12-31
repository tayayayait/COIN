import { randomUUID } from 'crypto';
import { calcLiquidationPrice, calcNotional, calcUnrealizedPnl } from '../../domain/metrics';
import { DEFAULT_TRADING_RULES, TradingRules } from '../../domain/requirements';
import { InstrumentType, OrderType, Side } from '../../domain/types';
import {
  AccountState,
  EngineOrder,
  FundingResult,
  LedgerEntry,
  LiquidityType,
  OrderRequest,
  OrderResult,
  PositionState,
  PriceUpdateResult,
  TradeFill,
} from './types';

interface FeeRates {
  maker: number;
  taker: number;
  liquidation: number;
}

const now = () => Date.now();

const orderKey = (userId: string, symbol: string) => `${userId}:${symbol}`;

const isLimitMatch = (side: Side, limitPrice: number, marketPrice: number) => {
  if (side === 'LONG') return marketPrice <= limitPrice;
  return marketPrice >= limitPrice;
};

const isStopTriggered = (side: Side, stopPrice: number, marketPrice: number) => {
  if (side === 'LONG') return marketPrice >= stopPrice;
  return marketPrice <= stopPrice;
};

export class MatchingEngine {
  private rules: TradingRules;
  private accounts = new Map<string, AccountState>();
  private positions = new Map<string, PositionState>();
  private orders = new Map<string, EngineOrder>();
  private openOrdersBySymbol = new Map<string, Set<string>>();

  constructor(rules: TradingRules = DEFAULT_TRADING_RULES) {
    this.rules = rules;
  }

  registerAccount(account: AccountState) {
    this.accounts.set(account.id, { ...account });
  }

  getAccount(accountId: string) {
    return this.accounts.get(accountId);
  }

  getPosition(userId: string, symbol: string) {
    return this.positions.get(orderKey(userId, symbol));
  }

  getOpenOrders(symbol?: string): EngineOrder[] {
    if (!symbol) {
      return Array.from(this.orders.values()).filter((o) => o.status === 'NEW');
    }
    const ids = this.openOrdersBySymbol.get(symbol) ?? new Set();
    return Array.from(ids).map((id) => this.orders.get(id)).filter(Boolean) as EngineOrder[];
  }

  placeOrder(request: OrderRequest, marketPrice: number): OrderResult {
    const account = this.accounts.get(request.accountId);
    if (!account) {
      return { order: this.buildRejectedOrder(request, 'Account not found'), trades: [], ledger: [], reason: 'ACCOUNT_NOT_FOUND' };
    }

    const validation = this.validateOrder(request, account);
    if (validation) {
      return { order: this.buildRejectedOrder(request, validation), trades: [], account, ledger: [], reason: validation };
    }

    const order: EngineOrder = {
      id: randomUUID(),
      userId: request.userId,
      accountId: request.accountId,
      symbol: request.symbol,
      instrumentType: request.instrumentType,
      side: request.side,
      type: request.type,
      status: 'NEW',
      timeInForce: request.timeInForce ?? 'GTC',
      qty: request.qty,
      price: request.price,
      stopPrice: request.stopPrice,
      filledQty: 0,
      avgPrice: undefined,
      fee: 0,
      leverage: request.leverage,
      marginMode: request.marginMode,
      reduceOnly: request.reduceOnly ?? false,
      clientOrderId: request.clientOrderId,
      resting: false,
      createdAt: now(),
      updatedAt: now(),
    };

    this.orders.set(order.id, order);

    if (order.type === 'MARKET') {
      return this.executeOrder(order, marketPrice, 'TAKER');
    }

    if (order.type === 'LIMIT') {
      if (order.price == null) {
        order.status = 'REJECTED';
        order.updatedAt = now();
        return { order, trades: [], account, ledger: [], reason: 'LIMIT_PRICE_REQUIRED' };
      }

      if (isLimitMatch(order.side, order.price, marketPrice)) {
        return this.executeOrder(order, marketPrice, 'TAKER');
      }

      this.addOpenOrder(order);
      return { order, trades: [], account, ledger: [] };
    }

    if (order.type === 'STOP') {
      if (order.stopPrice == null) {
        order.status = 'REJECTED';
        order.updatedAt = now();
        return { order, trades: [], account, ledger: [], reason: 'STOP_PRICE_REQUIRED' };
      }

      if (isStopTriggered(order.side, order.stopPrice, marketPrice)) {
        return this.executeOrder(order, marketPrice, 'TAKER');
      }

      this.addOpenOrder(order);
      return { order, trades: [], account, ledger: [] };
    }

    return { order, trades: [], account, ledger: [] };
  }

  cancelOrder(orderId: string, reason = 'USER_CANCEL'): EngineOrder | null {
    const order = this.orders.get(orderId);
    if (!order || order.status !== 'NEW') return null;
    order.status = 'CANCELED';
    order.updatedAt = now();
    this.removeOpenOrder(order);
    return order;
  }

  onPriceUpdate(symbol: string, marketPrice: number): PriceUpdateResult {
    const ordersToCheck = this.getOpenOrders(symbol);
    const filledOrders: EngineOrder[] = [];
    const trades: TradeFill[] = [];
    const positions: PositionState[] = [];
    const ledger: LedgerEntry[] = [];

    for (const order of ordersToCheck) {
      if (order.type === 'LIMIT' && order.price != null && isLimitMatch(order.side, order.price, marketPrice)) {
        const result = this.executeOrder(order, marketPrice, 'MAKER');
        filledOrders.push(result.order);
        trades.push(...result.trades);
        if (result.position) positions.push(result.position);
        ledger.push(...result.ledger);
      }

      if (order.type === 'STOP' && order.stopPrice != null && isStopTriggered(order.side, order.stopPrice, marketPrice)) {
        const result = this.executeOrder(order, marketPrice, 'TAKER');
        filledOrders.push(result.order);
        trades.push(...result.trades);
        if (result.position) positions.push(result.position);
        ledger.push(...result.ledger);
      }
    }

    // Update mark price for positions and check liquidation.
    for (const position of this.positions.values()) {
      if (position.symbol !== symbol || position.status !== 'OPEN') continue;
      position.markPrice = marketPrice;
      position.unrealizedPnl = calcUnrealizedPnl({
        side: position.side,
        entryPrice: position.entryPrice,
        markPrice: position.markPrice,
        qty: position.size,
      });
      position.updatedAt = now();

      const shouldLiquidate =
        (position.side === 'LONG' && marketPrice <= position.liqPrice) ||
        (position.side === 'SHORT' && marketPrice >= position.liqPrice);

      if (shouldLiquidate) {
        const liquidation = this.liquidatePosition(position, marketPrice);
        positions.push(liquidation.position);
        ledger.push(...liquidation.ledger);
      }
    }

    return { orders: filledOrders, trades, positions, ledger };
  }

  applyFunding(symbol: string, fundingRate: number): FundingResult {
    const affected: PositionState[] = [];
    const ledger: LedgerEntry[] = [];
    for (const position of this.positions.values()) {
      if (position.symbol !== symbol || position.status !== 'OPEN') continue;
      const notional = calcNotional(position.size, position.markPrice);
      if (notional === 0) continue;

      const direction = position.side === 'LONG' ? 1 : -1;
      const fundingPayment = notional * fundingRate * direction * -1;
      if (fundingPayment === 0) continue;

      const account = this.accounts.get(this.findAccountId(position.userId, position.instrumentType));
      if (!account) continue;

      account.equity += fundingPayment;
      account.availableMargin += fundingPayment;

      ledger.push(this.buildLedgerEntry(account, 'FUNDING', fundingPayment, 'position', position.id));
      affected.push(position);
    }
    return { positions: affected, ledger };
  }

  private validateOrder(request: OrderRequest, account: AccountState): string | null {
    if (request.qty <= 0) return 'INVALID_QTY';
    const rules = this.rules.instruments[request.instrumentType];
    if (!rules) return 'INVALID_INSTRUMENT';
    if (request.leverage < rules.leverage.min || request.leverage > rules.leverage.max) {
      return 'INVALID_LEVERAGE';
    }
    const priceForNotional = request.type === 'LIMIT' ? request.price ?? 0 : 1;
    const notional = request.qty * priceForNotional;
    if (notional > 0 && notional < rules.minNotional) {
      return 'MIN_NOTIONAL';
    }
    if (account.instrumentType !== request.instrumentType) return 'ACCOUNT_INSTRUMENT_MISMATCH';
    return null;
  }

  private executeOrder(order: EngineOrder, marketPrice: number, liquidity: LiquidityType): OrderResult {
    const account = this.accounts.get(order.accountId)!;
    const rules = this.rules.instruments[order.instrumentType];
    const feeRates: FeeRates = rules.fee;

    const fillPrice = order.type === 'LIMIT' && order.price != null && liquidity === 'MAKER'
      ? order.price
      : marketPrice;

    const positionKey = orderKey(order.userId, order.symbol);
    const existing = this.positions.get(positionKey);

    const closeQty = existing && existing.side !== order.side ? Math.min(existing.size, order.qty) : 0;
    const requestedRemaining = order.qty - closeQty;
    const remainingQty = order.reduceOnly ? 0 : requestedRemaining;
    const executedQty = order.reduceOnly ? closeQty : order.qty;

    if (order.reduceOnly && (!existing || closeQty <= 0)) {
      order.status = 'REJECTED';
      order.updatedAt = now();
      return { order, trades: [], account, ledger: [], reason: 'REDUCE_ONLY_NO_POSITION' };
    }

    const releasedMargin = existing && closeQty > 0
      ? this.calcInitialMargin(existing.size, existing.entryPrice, existing.leverage) * (closeQty / existing.size)
      : 0;

    const requiredMargin = remainingQty > 0
      ? this.calcInitialMargin(remainingQty, fillPrice, order.leverage)
      : 0;

    const fee = calcNotional(executedQty, fillPrice) * (liquidity === 'MAKER' ? feeRates.maker : feeRates.taker);

    const realizedPnlForCheck = existing && closeQty > 0
      ? calcUnrealizedPnl({
          side: existing.side,
          entryPrice: existing.entryPrice,
          markPrice: fillPrice,
          qty: closeQty,
        })
      : 0;

    if (account.availableMargin + releasedMargin + realizedPnlForCheck < requiredMargin + fee) {
      order.status = 'REJECTED';
      order.updatedAt = now();
      order.fee = 0;
      return { order, trades: [], account, ledger: [], reason: 'INSUFFICIENT_MARGIN' };
    }

    const trades: TradeFill[] = [];
    const ledger: LedgerEntry[] = [];

    const canClose = existing && closeQty > 0;
    if (canClose) {
      const realizedPnl = realizedPnlForCheck;

      account.realizedPnl += realizedPnl;
      account.equity += realizedPnl;
      account.availableMargin += releasedMargin + realizedPnl;

      existing.size -= closeQty;
      existing.realizedPnl += realizedPnl;
      existing.markPrice = fillPrice;
      existing.unrealizedPnl = calcUnrealizedPnl({
        side: existing.side,
        entryPrice: existing.entryPrice,
        markPrice: fillPrice,
        qty: existing.size,
      });
      existing.updatedAt = now();

      ledger.push(this.buildLedgerEntry(account, 'PNL_REALIZED', realizedPnl, 'position', existing.id));

      if (existing.size <= 0) {
        existing.status = 'CLOSED';
        existing.closedAt = now();
        this.positions.delete(positionKey);
      } else {
        existing.liqPrice = calcLiquidationPrice({
          side: existing.side,
          entryPrice: existing.entryPrice,
          leverage: existing.leverage,
          maintenanceMarginRate: rules.maintenance.rate,
        });
      }
    }

    if (remainingQty > 0) {
      if (existing && existing.status === 'OPEN' && existing.side === order.side && existing.leverage !== order.leverage) {
        order.status = 'REJECTED';
        order.updatedAt = now();
        return { order, trades: [], account, ledger: [], reason: 'LEVERAGE_MISMATCH' };
      }
      const { position } = this.openOrIncreasePosition(order, remainingQty, fillPrice, existing);
      account.availableMargin -= requiredMargin + fee;
      account.equity -= fee;
      account.unrealizedPnl = this.sumUnrealizedPnl(order.userId, order.instrumentType);

      ledger.push(this.buildLedgerEntry(account, 'TRADE_FEE', -fee, 'order', order.id));
      trades.push(this.buildTrade(order, fillPrice, executedQty, fee, liquidity));
      return this.finalizeOrder(order, trades, account, position, ledger, executedQty);
    }

    account.unrealizedPnl = this.sumUnrealizedPnl(order.userId, order.instrumentType);
    if (fee > 0) {
      account.availableMargin -= fee;
      account.equity -= fee;
      ledger.push(this.buildLedgerEntry(account, 'TRADE_FEE', -fee, 'order', order.id));
    }

    trades.push(this.buildTrade(order, fillPrice, executedQty, fee, liquidity));
    return this.finalizeOrder(order, trades, account, existing, ledger, executedQty);
  }

  private openOrIncreasePosition(order: EngineOrder, qty: number, price: number, existing?: PositionState): { position: PositionState } {
    const rules = this.rules.instruments[order.instrumentType];
    if (!existing || existing.status !== 'OPEN') {
      const position: PositionState = {
        id: randomUUID(),
        userId: order.userId,
        symbol: order.symbol,
        instrumentType: order.instrumentType,
        side: order.side,
        status: 'OPEN',
        size: qty,
        entryPrice: price,
        markPrice: price,
        leverage: order.leverage,
        marginMode: order.marginMode,
        unrealizedPnl: 0,
        realizedPnl: 0,
        liqPrice: calcLiquidationPrice({
          side: order.side,
          entryPrice: price,
          leverage: order.leverage,
          maintenanceMarginRate: rules.maintenance.rate,
        }),
        openedAt: now(),
        updatedAt: now(),
      };
      this.positions.set(orderKey(order.userId, order.symbol), position);
      return { position };
    }

    const newSize = existing.size + qty;
    const newEntry = (existing.entryPrice * existing.size + price * qty) / newSize;
    existing.size = newSize;
    existing.entryPrice = newEntry;
    existing.markPrice = price;
    existing.unrealizedPnl = calcUnrealizedPnl({
      side: existing.side,
      entryPrice: newEntry,
      markPrice: price,
      qty: newSize,
    });
    existing.liqPrice = calcLiquidationPrice({
      side: existing.side,
      entryPrice: newEntry,
      leverage: existing.leverage,
      maintenanceMarginRate: rules.maintenance.rate,
    });
    existing.updatedAt = now();
    return { position: existing };
  }

  private finalizeOrder(
    order: EngineOrder,
    trades: TradeFill[],
    account: AccountState,
    position?: PositionState,
    ledger: LedgerEntry[] = [],
    filledQty = order.qty,
  ): OrderResult {
    order.status = filledQty >= order.qty ? 'FILLED' : 'PARTIALLY_FILLED';
    order.filledQty = filledQty;
    order.avgPrice = trades.length ? trades[0].price : order.avgPrice;
    order.fee = trades.reduce((sum, trade) => sum + trade.fee, 0);
    order.updatedAt = now();
    this.removeOpenOrder(order);
    return { order, trades, account, position, ledger };
  }

  private liquidatePosition(position: PositionState, markPrice: number): { position: PositionState; ledger: LedgerEntry[] } {
    const accountId = this.findAccountId(position.userId, position.instrumentType);
    const account = this.accounts.get(accountId);
    if (!account) return { position, ledger: [] };
    const rules = this.rules.instruments[position.instrumentType];
    const notional = calcNotional(position.size, markPrice);
    const liquidationFee = notional * rules.fee.liquidation;

    const realizedPnl = calcUnrealizedPnl({
      side: position.side,
      entryPrice: position.entryPrice,
      markPrice,
      qty: position.size,
    });

    account.realizedPnl += realizedPnl - liquidationFee;
    account.equity += realizedPnl - liquidationFee;
    account.availableMargin += realizedPnl - liquidationFee;
    account.unrealizedPnl = this.sumUnrealizedPnl(position.userId, position.instrumentType);

    position.status = 'LIQUIDATED';
    position.markPrice = markPrice;
    position.unrealizedPnl = 0;
    position.realizedPnl += realizedPnl;
    position.closedAt = now();
    position.updatedAt = now();
    this.positions.delete(orderKey(position.userId, position.symbol));

    return {
      position,
      ledger: [
        this.buildLedgerEntry(account, 'PNL_REALIZED', realizedPnl, 'position', position.id),
        this.buildLedgerEntry(account, 'TRADE_FEE', -liquidationFee, 'liquidation', position.id, { liquidation: true }),
      ],
    };
  }

  private calcInitialMargin(qty: number, price: number, leverage: number): number {
    return calcNotional(qty, price) / leverage;
  }

  private sumUnrealizedPnl(userId: string, instrumentType: InstrumentType): number {
    let total = 0;
    for (const position of this.positions.values()) {
      if (position.userId !== userId || position.instrumentType !== instrumentType || position.status !== 'OPEN') continue;
      total += position.unrealizedPnl;
    }
    return total;
  }

  private buildTrade(order: EngineOrder, price: number, qty: number, fee: number, liquidity: LiquidityType): TradeFill {
    return {
      id: randomUUID(),
      orderId: order.id,
      userId: order.userId,
      symbol: order.symbol,
      side: order.side,
      price,
      qty,
      notional: calcNotional(qty, price),
      fee,
      liquidity,
      executedAt: now(),
    };
  }

  private buildLedgerEntry(
    account: AccountState,
    type: LedgerEntry['type'],
    amount: number,
    refType?: string,
    refId?: string,
    meta?: Record<string, unknown>,
  ): LedgerEntry {
    return {
      id: randomUUID(),
      userId: account.userId,
      accountId: account.id,
      type,
      currency: account.currency,
      amount,
      balanceAfter: account.equity,
      refType,
      refId,
      createdAt: now(),
      meta,
    };
  }

  private buildRejectedOrder(request: OrderRequest, reason: string): EngineOrder {
    return {
      id: randomUUID(),
      userId: request.userId,
      accountId: request.accountId,
      symbol: request.symbol,
      instrumentType: request.instrumentType,
      side: request.side,
      type: request.type,
      status: 'REJECTED',
      timeInForce: request.timeInForce ?? 'GTC',
      qty: request.qty,
      price: request.price,
      stopPrice: request.stopPrice,
      filledQty: 0,
      avgPrice: undefined,
      fee: 0,
      leverage: request.leverage,
      marginMode: request.marginMode,
      reduceOnly: request.reduceOnly ?? false,
      clientOrderId: request.clientOrderId,
      resting: false,
      createdAt: now(),
      updatedAt: now(),
    };
  }

  private addOpenOrder(order: EngineOrder) {
    order.resting = true;
    const set = this.openOrdersBySymbol.get(order.symbol) ?? new Set();
    set.add(order.id);
    this.openOrdersBySymbol.set(order.symbol, set);
  }

  private removeOpenOrder(order: EngineOrder) {
    if (!order.resting) return;
    const set = this.openOrdersBySymbol.get(order.symbol);
    if (!set) return;
    set.delete(order.id);
    if (set.size === 0) {
      this.openOrdersBySymbol.delete(order.symbol);
    }
  }

  private findAccountId(userId: string, instrumentType: InstrumentType): string {
    for (const account of this.accounts.values()) {
      if (account.userId === userId && account.instrumentType === instrumentType) {
        return account.id;
      }
    }
    return '';
  }
}

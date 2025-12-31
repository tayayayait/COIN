import { randomUUID } from 'crypto';
import { LedgerEntry } from '../engine/types';
import { LedgerStore, WalletStore } from '../storage/inMemory';

const now = () => Date.now();

export class WalletService {
  deposit(userId: string, asset: string, amount: number): { walletId: string; ledger: LedgerEntry } {
    const wallet = WalletStore.getOrCreate(userId, asset);
    wallet.total += amount;
    wallet.available += amount;
    wallet.updatedAt = now();
    WalletStore.update(wallet.id, wallet);
    const ledger = this.buildLedger(userId, wallet, 'DEPOSIT', amount);
    LedgerStore.add(ledger);
    return { walletId: wallet.id, ledger };
  }

  withdraw(userId: string, asset: string, amount: number): { walletId: string; ledger: LedgerEntry } {
    const wallet = WalletStore.getOrCreate(userId, asset);
    if (wallet.available < amount) {
      throw new Error('INSUFFICIENT_BALANCE');
    }
    wallet.total -= amount;
    wallet.available -= amount;
    wallet.updatedAt = now();
    WalletStore.update(wallet.id, wallet);
    const ledger = this.buildLedger(userId, wallet, 'WITHDRAW', -amount);
    LedgerStore.add(ledger);
    return { walletId: wallet.id, ledger };
  }

  listWallets(userId: string) {
    return WalletStore.listByUser(userId);
  }

  listLedger(userId: string) {
    return LedgerStore.listByUser(userId);
  }

  private buildLedger(
    userId: string,
    wallet: { id: string; asset: string; total: number },
    type: LedgerEntry['type'],
    amount: number,
  ): LedgerEntry {
    return {
      id: randomUUID(),
      userId,
      walletId: wallet.id,
      type,
      currency: wallet.asset,
      amount,
      balanceAfter: wallet.total,
      createdAt: now(),
      refType: 'wallet',
      refId: wallet.id,
    };
  }
}

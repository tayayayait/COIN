import { randomUUID } from 'crypto';
import { InstrumentType, MarginMode } from '../../domain/types';
import { DEFAULT_TRADING_RULES } from '../../domain/requirements';
import { LedgerEntry } from '../engine/types';

export type AuthProvider = 'LOCAL' | 'GOOGLE' | 'KAKAO' | 'NAVER' | 'APPLE' | 'GITHUB';

export interface UserRecord {
  id: string;
  email?: string;
  username: string;
  passwordHash?: string;
  provider: AuthProvider;
  providerId?: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'DELETED';
  createdAt: number;
  updatedAt: number;
}

export interface AccountRecord {
  id: string;
  userId: string;
  instrumentType: InstrumentType;
  currency: string;
  marginMode: MarginMode;
  leverageMax: number;
  equity: number;
  availableMargin: number;
  unrealizedPnl: number;
  realizedPnl: number;
  createdAt: number;
  updatedAt: number;
}

export interface WalletRecord {
  id: string;
  userId: string;
  asset: string;
  total: number;
  available: number;
  locked: number;
  createdAt: number;
  updatedAt: number;
}

export interface SessionRecord {
  id: string;
  userId: string;
  refreshToken: string;
  expiresAt: number;
  createdAt: number;
}

export interface RewardRecord {
  id: string;
  userId: string;
  points: number;
  reason: 'DAILY' | 'MISSION' | 'RANKING' | 'PROMO';
  metadata?: Record<string, unknown>;
  balanceAfter?: number;
  createdAt: number;
}

const users = new Map<string, UserRecord>();
const accounts = new Map<string, AccountRecord>();
const wallets = new Map<string, WalletRecord>();
const ledgers: LedgerEntry[] = [];
const sessions = new Map<string, SessionRecord>();
const rewards: RewardRecord[] = [];

const now = () => Date.now();

const walletKey = (userId: string, asset: string) => `${userId}:${asset.toUpperCase()}`;

export const UserStore = {
  create: (data: Omit<UserRecord, 'id' | 'createdAt' | 'updatedAt'>): UserRecord => {
    const user: UserRecord = {
      id: randomUUID(),
      createdAt: now(),
      updatedAt: now(),
      ...data,
    };
    users.set(user.id, user);
    return user;
  },
  update: (id: string, patch: Partial<UserRecord>): UserRecord | null => {
    const user = users.get(id);
    if (!user) return null;
    const next = { ...user, ...patch, updatedAt: now() };
    users.set(id, next);
    return next;
  },
  findByEmail: (email: string) => Array.from(users.values()).find((u) => u.email === email),
  findByProvider: (provider: AuthProvider, providerId: string) =>
    Array.from(users.values()).find((u) => u.provider === provider && u.providerId === providerId),
  findById: (id: string) => users.get(id),
};

export const AccountStore = {
  createDefaultAccounts: (userId: string) => {
    const accountsCreated: AccountRecord[] = [];
    for (const instrument of Object.keys(DEFAULT_TRADING_RULES.instruments) as InstrumentType[]) {
      const rule = DEFAULT_TRADING_RULES.instruments[instrument];
      const account: AccountRecord = {
        id: randomUUID(),
        userId,
        instrumentType: instrument,
        currency: rule.quoteCurrency,
        marginMode: DEFAULT_TRADING_RULES.marginMode,
        leverageMax: rule.leverage.max,
        equity: 0,
        availableMargin: 0,
        unrealizedPnl: 0,
        realizedPnl: 0,
        createdAt: now(),
        updatedAt: now(),
      };
      accounts.set(account.id, account);
      accountsCreated.push(account);
    }
    return accountsCreated;
  },
  listByUser: (userId: string) => Array.from(accounts.values()).filter((a) => a.userId === userId),
  getByUserInstrument: (userId: string, instrumentType: InstrumentType) =>
    Array.from(accounts.values()).find((a) => a.userId === userId && a.instrumentType === instrumentType),
  update: (id: string, patch: Partial<AccountRecord>) => {
    const account = accounts.get(id);
    if (!account) return null;
    const next = { ...account, ...patch, updatedAt: now() };
    accounts.set(id, next);
    return next;
  },
};

export const WalletStore = {
  getOrCreate: (userId: string, asset: string): WalletRecord => {
    const key = walletKey(userId, asset);
    const existing = wallets.get(key);
    if (existing) return existing;
    const wallet: WalletRecord = {
      id: randomUUID(),
      userId,
      asset: asset.toUpperCase(),
      total: 0,
      available: 0,
      locked: 0,
      createdAt: now(),
      updatedAt: now(),
    };
    wallets.set(key, wallet);
    return wallet;
  },
  listByUser: (userId: string) => Array.from(wallets.values()).filter((w) => w.userId === userId),
  update: (walletId: string, patch: Partial<WalletRecord>) => {
    const wallet = Array.from(wallets.values()).find((w) => w.id === walletId);
    if (!wallet) return null;
    const next = { ...wallet, ...patch, updatedAt: now() };
    wallets.set(walletKey(wallet.userId, wallet.asset), next);
    return next;
  },
};

export const LedgerStore = {
  add: (entry: LedgerEntry) => {
    ledgers.push(entry);
  },
  listByUser: (userId: string) => ledgers.filter((l) => l.userId === userId),
};

export const RewardStore = {
  add: (entry: RewardRecord) => {
    rewards.push(entry);
  },
  listByUser: (userId: string) => rewards.filter((r) => r.userId === userId),
};

export const SessionStore = {
  create: (userId: string, refreshToken: string, ttlMs: number): SessionRecord => {
    const session: SessionRecord = {
      id: randomUUID(),
      userId,
      refreshToken,
      expiresAt: now() + ttlMs,
      createdAt: now(),
    };
    sessions.set(refreshToken, session);
    return session;
  },
  get: (refreshToken: string) => sessions.get(refreshToken),
  delete: (refreshToken: string) => sessions.delete(refreshToken),
};

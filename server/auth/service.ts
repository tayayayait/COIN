import { randomUUID } from 'crypto';
import { ACCESS_TOKEN_TTL_MS, signAccessToken } from './jwt';
import { hashPassword, verifyPassword } from './password';
import { AccountStore, AuthProvider, SessionStore, UserStore, WalletStore } from '../storage/inMemory';

const REFRESH_TOKEN_TTL_MS = Number(process.env.REFRESH_TOKEN_TTL_MS ?? 1000 * 60 * 60 * 24 * 7);
const DEFAULT_WALLET_ASSETS = ['USDT', 'USD'];

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresIn: number;
  refreshTokenExpiresIn: number;
}

export class AuthService {
  async signUp(params: { email: string; username: string; password: string }) {
    const existing = UserStore.findByEmail(params.email);
    if (existing) {
      throw new Error('EMAIL_TAKEN');
    }
    const passwordHash = await hashPassword(params.password);
    const user = UserStore.create({
      email: params.email,
      username: params.username,
      passwordHash,
      provider: 'LOCAL',
      status: 'ACTIVE',
    });
    AccountStore.createDefaultAccounts(user.id);
    for (const asset of DEFAULT_WALLET_ASSETS) {
      WalletStore.getOrCreate(user.id, asset);
    }
    return { user, tokens: this.issueTokens(user.id, user.username, user.provider) };
  }

  async login(params: { email: string; password: string }) {
    const user = UserStore.findByEmail(params.email);
    if (!user || !user.passwordHash) {
      throw new Error('INVALID_CREDENTIALS');
    }
    const ok = await verifyPassword(params.password, user.passwordHash);
    if (!ok) {
      throw new Error('INVALID_CREDENTIALS');
    }
    return { user, tokens: this.issueTokens(user.id, user.username, user.provider) };
  }

  async socialLogin(params: { provider: AuthProvider; providerId: string; email?: string; username?: string }) {
    let user = UserStore.findByProvider(params.provider, params.providerId);
    if (!user) {
      user = UserStore.create({
        email: params.email,
        username: params.username ?? `${params.provider.toLowerCase()}_${params.providerId.slice(0, 6)}`,
        provider: params.provider,
        providerId: params.providerId,
        status: 'ACTIVE',
      });
      AccountStore.createDefaultAccounts(user.id);
      for (const asset of DEFAULT_WALLET_ASSETS) {
        WalletStore.getOrCreate(user.id, asset);
      }
    }
    return { user, tokens: this.issueTokens(user.id, user.username, user.provider) };
  }

  refresh(refreshToken: string) {
    const session = SessionStore.get(refreshToken);
    if (!session) {
      throw new Error('INVALID_REFRESH');
    }
    if (session.expiresAt < Date.now()) {
      SessionStore.delete(refreshToken);
      throw new Error('REFRESH_EXPIRED');
    }
    const user = UserStore.findById(session.userId);
    if (!user) {
      throw new Error('INVALID_USER');
    }
    return { user, tokens: this.issueTokens(user.id, user.username, user.provider) };
  }

  logout(refreshToken: string) {
    SessionStore.delete(refreshToken);
  }

  private issueTokens(userId: string, username: string, provider: string): AuthTokens {
    const accessToken = signAccessToken({ sub: userId, username, provider });
    const refreshToken = randomUUID();
    SessionStore.create(userId, refreshToken, REFRESH_TOKEN_TTL_MS);
    return {
      accessToken,
      refreshToken,
      accessTokenExpiresIn: ACCESS_TOKEN_TTL_MS,
      refreshTokenExpiresIn: REFRESH_TOKEN_TTL_MS,
    };
  }
}

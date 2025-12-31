import { Router } from 'express';
import { AuthService } from './service';
import { requireAuth, AuthedRequest } from './middleware';
import { asEnum, asString, optionalString } from '../utils/validation';
import { UserStore } from '../storage/inMemory';

const service = new AuthService();

const router = Router();

router.post('/signup', async (req, res) => {
  try {
    const email = asString(req.body?.email, 'email');
    const username = asString(req.body?.username, 'username');
    const password = asString(req.body?.password, 'password');
    const result = await service.signUp({ email, username, password });
    return res.json({ user: sanitizeUser(result.user), tokens: result.tokens });
  } catch (err) {
    return res.status(400).json({ error: String(err).replace('Error: ', '') });
  }
});

router.post('/login', async (req, res) => {
  try {
    const email = asString(req.body?.email, 'email');
    const password = asString(req.body?.password, 'password');
    const result = await service.login({ email, password });
    return res.json({ user: sanitizeUser(result.user), tokens: result.tokens });
  } catch (err) {
    return res.status(400).json({ error: String(err).replace('Error: ', '') });
  }
});

router.post('/social', async (req, res) => {
  try {
    const provider = asEnum(req.body?.provider, ['LOCAL', 'GOOGLE', 'KAKAO', 'NAVER', 'APPLE', 'GITHUB'] as const, 'provider');
    if (provider === 'LOCAL') {
      return res.status(400).json({ error: 'INVALID_PROVIDER' });
    }
    const providerId = asString(req.body?.providerId, 'providerId');
    const email = optionalString(req.body?.email);
    const username = optionalString(req.body?.username);
    const result = await service.socialLogin({ provider, providerId, email, username });
    return res.json({ user: sanitizeUser(result.user), tokens: result.tokens });
  } catch (err) {
    return res.status(400).json({ error: String(err).replace('Error: ', '') });
  }
});

router.post('/refresh', (req, res) => {
  try {
    const refreshToken = asString(req.body?.refreshToken, 'refreshToken');
    const result = service.refresh(refreshToken);
    return res.json({ user: sanitizeUser(result.user), tokens: result.tokens });
  } catch (err) {
    return res.status(401).json({ error: String(err).replace('Error: ', '') });
  }
});

router.post('/logout', (req, res) => {
  try {
    const refreshToken = asString(req.body?.refreshToken, 'refreshToken');
    service.logout(refreshToken);
    return res.json({ ok: true });
  } catch (err) {
    return res.status(400).json({ error: String(err).replace('Error: ', '') });
  }
});

router.get('/me', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user ? UserStore.findById(req.user.userId) : null;
  if (!user) {
    return res.status(404).json({ error: 'USER_NOT_FOUND' });
  }
  return res.json({ user: sanitizeUser(user) });
});

const sanitizeUser = (user: { passwordHash?: string }) => {
  const { passwordHash, ...rest } = user;
  return rest;
};

export default router;

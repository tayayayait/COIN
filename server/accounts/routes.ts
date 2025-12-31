import { Router } from 'express';
import { requireAuth, AuthedRequest } from '../auth/middleware';
import { AccountStore } from '../storage/inMemory';

const router = Router();

router.get('/', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.user?.userId;
  if (!userId) return res.status(401).json({ error: 'UNAUTHORIZED' });
  return res.json({ accounts: AccountStore.listByUser(userId) });
});

export default router;

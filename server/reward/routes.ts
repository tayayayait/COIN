import { Router } from 'express';
import { requireAuth, AuthedRequest } from '../auth/middleware';
import { RewardStore } from '../storage/inMemory';

const router = Router();

router.get('/', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.user?.userId;
  if (!userId) return res.status(401).json({ error: 'UNAUTHORIZED' });
  return res.json({ rewards: RewardStore.listByUser(userId) });
});

export default router;

import { Router } from 'express';
import { asString } from '../utils/validation';
import { RankingService } from './service';
import { RankingStore } from './store';

const router = Router();
const service = new RankingService();

const adminOnly = (req: any, res: any, next: any) => {
  const adminKey = process.env.ADMIN_KEY;
  if (!adminKey) return next();
  const header = req.headers['x-admin-key'];
  if (header !== adminKey) {
    return res.status(403).json({ error: 'FORBIDDEN' });
  }
  return next();
};

router.post('/compute', adminOnly, (req, res) => {
  try {
    const period = asString(req.body?.period, 'period').toUpperCase() as 'DAILY' | 'WEEKLY' | 'MONTHLY';
    const periodStart = asString(req.body?.periodStart, 'periodStart');
    const periodEnd = asString(req.body?.periodEnd, 'periodEnd');
    const snapshots = Array.isArray(req.body?.snapshots) ? req.body.snapshots : undefined;
    const snapshot = service.computePeriod({ period, periodStart, periodEnd, snapshots });
    const rewards = service.payoutRewards({ snapshot });
    return res.json({ snapshot, rewards });
  } catch (err) {
    return res.status(400).json({ error: String(err).replace('Error: ', '') });
  }
});

router.get('/:period/:date', (req, res) => {
  const period = req.params.period?.toUpperCase();
  const date = req.params.date;
  const snapshot = RankingStore.get(period, date);
  if (!snapshot) return res.status(404).json({ error: 'NOT_FOUND' });
  return res.json({ snapshot });
});

export default router;

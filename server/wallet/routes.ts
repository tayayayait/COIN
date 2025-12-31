import { Router } from 'express';
import { requireAuth, AuthedRequest } from '../auth/middleware';
import { WalletService } from './service';
import { asPositiveNumber, asString } from '../utils/validation';

const router = Router();
const service = new WalletService();

router.get('/', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.user?.userId;
  if (!userId) return res.status(401).json({ error: 'UNAUTHORIZED' });
  return res.json({ wallets: service.listWallets(userId) });
});

router.post('/deposit', requireAuth, (req: AuthedRequest, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'UNAUTHORIZED' });
    const asset = asString(req.body?.asset, 'asset');
    const amount = asPositiveNumber(req.body?.amount, 'amount');
    const result = service.deposit(userId, asset, amount);
    return res.json({ ok: true, walletId: result.walletId, ledger: result.ledger });
  } catch (err) {
    return res.status(400).json({ error: String(err).replace('Error: ', '') });
  }
});

router.post('/withdraw', requireAuth, (req: AuthedRequest, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'UNAUTHORIZED' });
    const asset = asString(req.body?.asset, 'asset');
    const amount = asPositiveNumber(req.body?.amount, 'amount');
    const result = service.withdraw(userId, asset, amount);
    return res.json({ ok: true, walletId: result.walletId, ledger: result.ledger });
  } catch (err) {
    return res.status(400).json({ error: String(err).replace('Error: ', '') });
  }
});

router.get('/ledger', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.user?.userId;
  if (!userId) return res.status(401).json({ error: 'UNAUTHORIZED' });
  return res.json({ ledger: service.listLedger(userId) });
});

export default router;

import express from 'express';
import authRoutes from './auth/routes';
import walletRoutes from './wallet/routes';
import accountRoutes from './accounts/routes';
import rankingRoutes from './ranking/routes';
import rewardRoutes from './reward/routes';
import marketRoutes from './markets/routes';
import { incMetric, snapshotMetrics } from './observability/metrics';
import { logError, logInfo } from './observability/logger';

const app = express();
const port = Number(process.env.API_PORT ?? 4020);

app.use(express.json({ limit: '1mb' }));
app.use((req, res, next) => {
  incMetric('httpRequests');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  return next();
});

app.get('/health', (_req, res) => res.json({ ok: true }));
app.get('/metrics', (_req, res) => res.json(snapshotMetrics()));
app.use('/auth', authRoutes);
app.use('/accounts', accountRoutes);
app.use('/wallets', walletRoutes);
app.use('/rankings', rankingRoutes);
app.use('/rewards', rewardRoutes);
app.use('/markets', marketRoutes);

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  incMetric('httpErrors');
  logError('http_error', { error: String(err) });
  res.status(500).json({ error: 'INTERNAL_ERROR' });
});

app.listen(port, () => {
  logInfo('http_api_started', { port });
});

import express from 'express';
import { searchMarkets } from './search';

const router = express.Router();

router.get('/search', async (req, res, next) => {
  try {
    const query = String(req.query.q ?? '').trim();
    const quote = String(req.query.quote ?? 'USDT').toUpperCase();
    const limitParam = Number(req.query.limit ?? 50);
    const limit = Number.isFinite(limitParam) ? limitParam : 50;
    const results = await searchMarkets({ query, quoteAsset: quote, limit });
    res.json({ query, results });
  } catch (err) {
    next(err);
  }
});

export default router;

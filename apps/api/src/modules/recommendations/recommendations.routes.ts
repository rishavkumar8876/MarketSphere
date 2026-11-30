import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRoles } from '../../middleware/auth.js';
import { getRecommendationsWithFallback, normalizeCatalogFeed } from '../../integrations/pythonServices.js';

export const recommendationsRouter = Router();

recommendationsRouter.get('/recommendations', async (req, res, next) => {
  try {
    const userId = typeof req.query.userId === 'string' ? req.query.userId : undefined;
    const limit = Math.min(20, Math.max(1, Number(req.query.limit ?? 5)));
    const data = await getRecommendationsWithFallback(userId, limit);
    res.status(200).json({ success: true, data, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

const feedSchema = z.object({
  items: z.array(z.record(z.unknown())).min(1).max(1000),
});

recommendationsRouter.post(
  '/seller/feeds/normalize',
  authenticate,
  requireRoles('seller', 'admin'),
  async (req, res, next) => {
    try {
      const { items } = feedSchema.parse(req.body);
      const data = await normalizeCatalogFeed(items);
      res.status(200).json({ success: true, data, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  }
);

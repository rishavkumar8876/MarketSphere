import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../../config/db.js';
import { authenticate, requireRoles } from '../../middleware/auth.js';
import { NotFoundError } from '../../utils/errors.js';

export const adminRouter = Router();
adminRouter.use(authenticate, requireRoles('admin'));

const updateSellerStatusSchema = z.object({
  status: z.enum(['PENDING', 'APPROVED', 'SUSPENDED', 'REJECTED']),
  commissionRateBps: z.number().int().min(0).max(5000).optional(),
});

adminRouter.get('/sellers', async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT s.*, u.email, u.full_name
       FROM sellers s
       JOIN users u ON u.id = s.user_id
       ORDER BY s.created_at DESC`
    );
    res.status(200).json({ success: true, data: rows.rows, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/sellers/:id/status', async (req, res, next) => {
  try {
    const input = updateSellerStatusSchema.parse(req.body);
    const updated = await query(
      `UPDATE sellers
       SET status = $1,
           commission_rate_bps = COALESCE($2, commission_rate_bps),
           updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [input.status, input.commissionRateBps ?? null, req.params.id]
    );
    if (!updated.rows[0]) throw new NotFoundError('Seller not found');
    res.status(200).json({ success: true, data: updated.rows[0], requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/settlements/run', async (req, res, next) => {
  try {
    const settlements = await withTransaction(async (client) => {
      const grouped = await client.query<{
        seller_id: string;
        gross_cents: string;
        commission_cents: string;
        net_payout_cents: string;
      }>(
        `SELECT seller_id,
                SUM(gross_cents) AS gross_cents,
                SUM(commission_cents) AS commission_cents,
                SUM(net_seller_cents) AS net_payout_cents
         FROM commissions
         WHERE settlement_id IS NULL
         GROUP BY seller_id`
      );

      const created = [];
      for (const row of grouped.rows) {
        const sRes = await client.query<{ id: string }>(
          `INSERT INTO seller_settlements (seller_id, period_start, period_end, gross_cents, commission_cents, net_payout_cents, status, payout_reference)
           VALUES ($1, NOW() - INTERVAL '30 days', NOW(), $2, $3, $4, 'PAID', $5)
           RETURNING *`,
          [
            row.seller_id,
            row.gross_cents,
            row.commission_cents,
            row.net_payout_cents,
            `stl_${Date.now().toString(36)}_${row.seller_id.slice(0, 6)}`,
          ]
        );
        await client.query(
          `UPDATE commissions SET settlement_id = $1 WHERE seller_id = $2 AND settlement_id IS NULL`,
          [sRes.rows[0].id, row.seller_id]
        );
        created.push(sRes.rows[0]);
      }
      return created;
    });

    res.status(201).json({ success: true, data: settlements, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/analytics/overview', async (req, res, next) => {
  try {
    const [ordersStats, sellersStats, productsStats] = await Promise.all([
      query(
        `SELECT COUNT(*)::int AS total_orders,
                COALESCE(SUM(total_cents), 0)::bigint AS gmv_cents
         FROM orders WHERE status != 'CANCELLED'`
      ),
      query(`SELECT COUNT(*)::int AS total_sellers FROM sellers WHERE status = 'APPROVED'`),
      query(`SELECT COUNT(*)::int AS active_products FROM products WHERE status = 'ACTIVE'`),
    ]);

    res.status(200).json({
      success: true,
      data: {
        ...ordersStats.rows[0],
        ...sellersStats.rows[0],
        ...productsStats.rows[0],
      },
      requestId: req.requestId,
    });
  } catch (err) {
    next(err);
  }
});

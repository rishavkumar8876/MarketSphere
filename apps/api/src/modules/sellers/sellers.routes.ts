import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../../config/db.js';
import { authenticate, requireRoles } from '../../middleware/auth.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../../utils/errors.js';

export const sellersRouter = Router();

const onboardSchema = z.object({
  businessName: z.string().min(2).max(200).trim(),
  description: z.string().max(2000).optional(),
  supportEmail: z.string().email().optional(),
  taxId: z.string().max(100).optional(),
});

const updateProfileSchema = z.object({
  businessName: z.string().min(2).max(200).trim().optional(),
  description: z.string().max(2000).optional(),
  supportEmail: z.string().email().optional(),
  payoutAccountRef: z.string().max(255).optional(),
});

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');
}

sellersRouter.post('/onboard', authenticate, async (req, res, next) => {
  try {
    const input = onboardSchema.parse(req.body);
    const userId = req.user!.userId;

    const existing = await query<{ id: string }>('SELECT id FROM sellers WHERE user_id = $1', [userId]);
    if (existing.rows.length > 0) {
      throw new ConflictError('Seller profile already exists for this user', 'SELLER_EXISTS');
    }

    const baseSlug = slugify(input.businessName) || 'seller';
    const slug = `${baseSlug}-${userId.slice(0, 6)}`;

    const seller = await withTransaction(async (client) => {
      const sRes = await client.query<{ id: string; business_name: string; slug: string; status: string }>(
        `INSERT INTO sellers (user_id, business_name, slug, status)
         VALUES ($1, $2, $3, 'PENDING')
         RETURNING id, business_name, slug, status`,
        [userId, input.businessName, slug]
      );
      const created = sRes.rows[0];

      await client.query(
        `INSERT INTO seller_profiles (seller_id, description, support_email, tax_id)
         VALUES ($1, $2, $3, $4)`,
        [created.id, input.description ?? null, input.supportEmail ?? req.user!.email, input.taxId ?? null]
      );

      const roleRes = await client.query<{ id: string }>(`SELECT id FROM roles WHERE name = 'seller'`);
      if (roleRes.rows[0]) {
        await client.query(
          `INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [userId, roleRes.rows[0].id]
        );
      }
      return created;
    });

    res.status(201).json({ success: true, data: seller, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

sellersRouter.get('/me', authenticate, requireRoles('seller'), async (req, res, next) => {
  try {
    const resDb = await query(
      `SELECT s.id, s.business_name, s.slug, s.status, s.commission_rate_bps,
              sp.description, sp.support_email, sp.payout_account_ref, sp.logo_url
       FROM sellers s
       LEFT JOIN seller_profiles sp ON sp.seller_id = s.id
       WHERE s.user_id = $1`,
      [req.user!.userId]
    );
    if (!resDb.rows[0]) {
      throw new NotFoundError('Seller profile not found');
    }
    res.status(200).json({ success: true, data: resDb.rows[0], requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

sellersRouter.patch('/me', authenticate, requireRoles('seller'), async (req, res, next) => {
  try {
    const input = updateProfileSchema.parse(req.body);
    const sellerRes = await query<{ id: string }>('SELECT id FROM sellers WHERE user_id = $1', [req.user!.userId]);
    const seller = sellerRes.rows[0];
    if (!seller) {
      throw new NotFoundError('Seller profile not found');
    }

    await withTransaction(async (client) => {
      if (input.businessName) {
        await client.query('UPDATE sellers SET business_name = $1, updated_at = NOW() WHERE id = $2', [
          input.businessName,
          seller.id,
        ]);
      }
      await client.query(
        `UPDATE seller_profiles
         SET description = COALESCE($1, description),
             support_email = COALESCE($2, support_email),
             payout_account_ref = COALESCE($3, payout_account_ref),
             updated_at = NOW()
         WHERE seller_id = $4`,
        [input.description ?? null, input.supportEmail ?? null, input.payoutAccountRef ?? null, seller.id]
      );
    });

    res.status(200).json({ success: true, data: { updated: true }, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

sellersRouter.get('/me/analytics', authenticate, requireRoles('seller'), async (req, res, next) => {
  try {
    const sellerId = req.user!.sellerId;
    if (!sellerId) throw new ForbiddenError('Seller account not linked');

    const stats = await query(
      `SELECT COUNT(DISTINCT oi.order_id)::int AS total_orders,
              COALESCE(SUM(oi.line_total_cents), 0)::bigint AS gross_revenue_cents,
              COALESCE(SUM(c.commission_cents), 0)::bigint AS total_commission_cents,
              COALESCE(SUM(c.net_seller_cents), 0)::bigint AS net_earnings_cents
       FROM order_items oi
       LEFT JOIN commissions c ON c.order_item_id = oi.id
       WHERE oi.seller_id = $1`,
      [sellerId]
    );
    res.status(200).json({ success: true, data: stats.rows[0], requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

sellersRouter.get('/me/settlements', authenticate, requireRoles('seller'), async (req, res, next) => {
  try {
    const sellerId = req.user!.sellerId;
    if (!sellerId) throw new ForbiddenError('Seller account not linked');

    const rows = await query(
      `SELECT id, period_start, period_end, gross_cents, commission_cents, net_payout_cents, status, payout_reference, created_at
       FROM seller_settlements
       WHERE seller_id = $1
       ORDER BY created_at DESC`,
      [sellerId]
    );
    res.status(200).json({ success: true, data: rows.rows, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

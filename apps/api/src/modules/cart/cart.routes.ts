import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../../config/db.js';
import { authenticate } from '../../middleware/auth.js';
import { BadRequestError, ConflictError, NotFoundError } from '../../utils/errors.js';

export const cartRouter = Router();
cartRouter.use(authenticate);

const addItemSchema = z.object({
  variantId: z.string().uuid(),
  qty: z.number().int().min(1).max(50),
});

const updateItemSchema = z.object({
  qty: z.number().int().min(1).max(50),
});

const applyCouponSchema = z.object({
  code: z.string().min(2).max(60).trim().toUpperCase(),
});

async function getOrCreateCart(customerId: string): Promise<string> {
  const res = await query<{ id: string }>(
    `INSERT INTO carts (customer_id)
     VALUES ($1)
     ON CONFLICT (customer_id) DO UPDATE SET updated_at = NOW()
     RETURNING id`,
    [customerId]
  );
  return res.rows[0].id;
}

cartRouter.get('/', async (req, res, next) => {
  try {
    const cartId = await getOrCreateCart(req.user!.userId);
    const cartRes = await query<{ applied_coupon_code: string | null }>(
      `SELECT applied_coupon_code FROM carts WHERE id = $1`,
      [cartId]
    );
    const itemsRes = await query(
      `SELECT ci.id, ci.qty, pv.id AS variant_id, pv.sku, pv.title AS variant_title,
              pv.price_cents, pv.currency, p.id AS product_id, p.title AS product_title, p.slug,
              s.business_name AS seller_name,
              COALESCE(SUM(i.on_hand_qty - i.reserved_qty), 0)::int AS available_qty
       FROM cart_items ci
       JOIN product_variants pv ON pv.id = ci.variant_id
       JOIN products p ON p.id = pv.product_id
       JOIN sellers s ON s.id = p.seller_id
       LEFT JOIN inventory i ON i.variant_id = pv.id
       WHERE ci.cart_id = $1
       GROUP BY ci.id, pv.id, p.id, s.id
       ORDER BY ci.created_at ASC`,
      [cartId]
    );

    const subtotalCents = itemsRes.rows.reduce(
      (sum, item) => sum + Number(item.price_cents) * Number(item.qty),
      0
    );

    res.status(200).json({
      success: true,
      data: {
        cartId,
        appliedCouponCode: cartRes.rows[0]?.applied_coupon_code ?? null,
        items: itemsRes.rows,
        subtotalCents,
      },
      requestId: req.requestId,
    });
  } catch (err) {
    next(err);
  }
});

cartRouter.post('/items', async (req, res, next) => {
  try {
    const input = addItemSchema.parse(req.body);
    const cartId = await getOrCreateCart(req.user!.userId);

    const variantRes = await query<{ id: string }>(
      `SELECT pv.id FROM product_variants pv
       JOIN products p ON p.id = pv.product_id
       WHERE pv.id = $1 AND pv.is_active = TRUE AND p.status = 'ACTIVE'`,
      [input.variantId]
    );
    if (!variantRes.rows[0]) {
      throw new NotFoundError('Active product variant not found');
    }

    const itemRes = await query(
      `INSERT INTO cart_items (cart_id, variant_id, qty)
       VALUES ($1, $2, $3)
       ON CONFLICT (cart_id, variant_id)
       DO UPDATE SET qty = LEAST(50, cart_items.qty + EXCLUDED.qty)
       RETURNING *`,
      [cartId, input.variantId, input.qty]
    );

    res.status(201).json({ success: true, data: itemRes.rows[0], requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

cartRouter.patch('/items/:itemId', async (req, res, next) => {
  try {
    const input = updateItemSchema.parse(req.body);
    const cartId = await getOrCreateCart(req.user!.userId);
    const updated = await query(
      `UPDATE cart_items SET qty = $1 WHERE id = $2 AND cart_id = $3 RETURNING *`,
      [input.qty, req.params.itemId, cartId]
    );
    if (!updated.rows[0]) throw new NotFoundError('Cart item not found');
    res.status(200).json({ success: true, data: updated.rows[0], requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

cartRouter.delete('/items/:itemId', async (req, res, next) => {
  try {
    const cartId = await getOrCreateCart(req.user!.userId);
    const deleted = await query(
      `DELETE FROM cart_items WHERE id = $1 AND cart_id = $2 RETURNING id`,
      [req.params.itemId, cartId]
    );
    if (!deleted.rows[0]) throw new NotFoundError('Cart item not found');
    res.status(200).json({ success: true, data: { deleted: true }, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

cartRouter.post('/apply-coupon', async (req, res, next) => {
  try {
    const { code } = applyCouponSchema.parse(req.body);
    const customerId = req.user!.userId;

    await withTransaction(async (client) => {
      const couponRes = await client.query<{
        id: string;
        code: string;
        max_redemptions: number | null;
        per_user_limit: number;
        redemption_count: number;
        discount_type: string;
        value: number;
        min_subtotal_cents: string;
        starts_at: Date;
        ends_at: Date;
        discount_active: boolean;
      }>(
        `SELECT c.id, c.code, c.max_redemptions, c.per_user_limit, c.redemption_count,
                d.discount_type, d.value, d.min_subtotal_cents, d.starts_at, d.ends_at, d.is_active AS discount_active
         FROM coupons c
         JOIN discounts d ON d.id = c.discount_id
         WHERE c.code = $1 AND c.is_active = TRUE`,
        [code]
      );

      const coupon = couponRes.rows[0];
      if (!coupon || !coupon.discount_active) {
        throw new BadRequestError('Invalid or inactive coupon code', undefined, 'INVALID_COUPON');
      }

      const now = new Date();
      if (now < new Date(coupon.starts_at) || now > new Date(coupon.ends_at)) {
        throw new BadRequestError('Coupon is expired or not yet active', undefined, 'COUPON_EXPIRED');
      }

      if (coupon.max_redemptions !== null && coupon.redemption_count >= coupon.max_redemptions) {
        throw new ConflictError('Coupon redemption limit reached', 'COUPON_LIMIT_REACHED');
      }

      const userRedemptions = await client.query<{ cnt: string }>(
        `SELECT COUNT(*) AS cnt FROM coupon_redemptions WHERE coupon_id = $1 AND user_id = $2`,
        [coupon.id, customerId]
      );
      if (Number(userRedemptions.rows[0].cnt) >= coupon.per_user_limit) {
        throw new ConflictError('You have already used this coupon', 'COUPON_USER_LIMIT');
      }

      await client.query(
        `UPDATE carts SET applied_coupon_code = $1, updated_at = NOW() WHERE customer_id = $2`,
        [coupon.code, customerId]
      );
    });

    res.status(200).json({ success: true, data: { appliedCouponCode: code }, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

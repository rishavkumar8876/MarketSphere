import { Router } from 'express';
import { z } from 'zod';
import { withTransaction } from '../../config/db.js';
import { authenticate } from '../../middleware/auth.js';
import { BadRequestError, ConflictError } from '../../utils/errors.js';
import { reserveForOrder } from '../inventory/inventory.service.js';

export const checkoutRouter = Router();
checkoutRouter.use(authenticate);

const checkoutSchema = z.object({
  shippingAddress: z.object({
    line1: z.string().min(3).max(255),
    line2: z.string().max(255).optional(),
    city: z.string().min(2).max(100),
    state: z.string().min(2).max(100),
    postalCode: z.string().min(3).max(30),
    country: z.string().length(2).default('US'),
  }),
  idempotencyKey: z.string().min(8).max(200).optional(),
});

checkoutRouter.post('/', async (req, res, next) => {
  try {
    const input = checkoutSchema.parse(req.body);
    const idempotencyKey = req.header('idempotency-key') || input.idempotencyKey;
    if (!idempotencyKey) {
      throw new BadRequestError('Idempotency-Key header or idempotencyKey field is required');
    }

    const customerId = req.user!.userId;

    const result = await withTransaction(async (client) => {
      // 1. Idempotent retry check
      const existingOrder = await client.query(
        `SELECT * FROM orders WHERE customer_id = $1 AND idempotency_key = $2`,
        [customerId, idempotencyKey]
      );
      if (existingOrder.rows[0]) {
        return { deduplicated: true, order: existingOrder.rows[0] };
      }

      // 2. Load cart & items
      const cartRes = await client.query<{ id: string; applied_coupon_code: string | null }>(
        `SELECT id, applied_coupon_code FROM carts WHERE customer_id = $1 FOR UPDATE`,
        [customerId]
      );
      const cart = cartRes.rows[0];
      if (!cart) {
        throw new BadRequestError('Cart is empty');
      }

      const itemsRes = await client.query<{
        variant_id: string;
        qty: number;
        sku: string;
        variant_title: string;
        price_cents: string;
        product_title: string;
        seller_id: string;
        commission_rate_bps: number;
      }>(
        `SELECT ci.variant_id, ci.qty, pv.sku, pv.title AS variant_title, pv.price_cents,
                p.title AS product_title, p.seller_id, s.commission_rate_bps
         FROM cart_items ci
         JOIN product_variants pv ON pv.id = ci.variant_id
         JOIN products p ON p.id = pv.product_id
         JOIN sellers s ON s.id = p.seller_id
         WHERE ci.cart_id = $1`,
        [cart.id]
      );

      if (itemsRes.rows.length === 0) {
        throw new BadRequestError('Cart is empty');
      }

      const subtotalCents = itemsRes.rows.reduce(
        (sum, row) => sum + Number(row.price_cents) * row.qty,
        0
      );

      // 3. Server-side coupon calculation with row-level lock to prevent discount abuse
      let discountCents = 0;
      let appliedCouponId: string | null = null;
      if (cart.applied_coupon_code) {
        const couponRes = await client.query<{
          id: string;
          max_redemptions: number | null;
          per_user_limit: number;
          redemption_count: number;
          discount_type: string;
          value: number;
          min_subtotal_cents: string;
          max_discount_cents: string | null;
        }>(
          `SELECT c.id, c.max_redemptions, c.per_user_limit, c.redemption_count,
                  d.discount_type, d.value, d.min_subtotal_cents, d.max_discount_cents
           FROM coupons c
           JOIN discounts d ON d.id = c.discount_id
           WHERE c.code = $1 AND c.is_active = TRUE AND d.is_active = TRUE
             AND NOW() BETWEEN d.starts_at AND d.ends_at
           FOR UPDATE OF c`,
          [cart.applied_coupon_code]
        );

        const coupon = couponRes.rows[0];
        if (coupon) {
          if (coupon.max_redemptions !== null && coupon.redemption_count >= coupon.max_redemptions) {
            throw new ConflictError('Coupon redemption limit reached', 'COUPON_LIMIT_REACHED');
          }
          const userUsed = await client.query<{ cnt: string }>(
            `SELECT COUNT(*) AS cnt FROM coupon_redemptions WHERE coupon_id = $1 AND user_id = $2`,
            [coupon.id, customerId]
          );
          if (Number(userUsed.rows[0].cnt) >= coupon.per_user_limit) {
            throw new ConflictError('Coupon per-user limit reached', 'COUPON_USER_LIMIT');
          }
          if (subtotalCents >= Number(coupon.min_subtotal_cents)) {
            if (coupon.discount_type === 'PERCENTAGE') {
              discountCents = Math.floor((subtotalCents * coupon.value) / 100);
            } else {
              discountCents = coupon.value;
            }
            if (coupon.max_discount_cents !== null) {
              discountCents = Math.min(discountCents, Number(coupon.max_discount_cents));
            }
            discountCents = Math.min(discountCents, subtotalCents);
            appliedCouponId = coupon.id;
          }
        }
      }

      const shippingCents = subtotalCents >= 10000 ? 0 : 999;
      const taxCents = Math.floor((subtotalCents - discountCents) * 0.08);
      const totalCents = Math.max(0, subtotalCents - discountCents + shippingCents + taxCents);
      const orderNumber = `MS-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

      // 4. Create Order
      const orderRes = await client.query(
        `INSERT INTO orders (
           order_number, customer_id, status, subtotal_cents, discount_cents,
           shipping_cents, tax_cents, total_cents, shipping_address, coupon_code, idempotency_key
         )
         VALUES ($1, $2, 'RESERVED', $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING *`,
        [
          orderNumber,
          customerId,
          subtotalCents,
          discountCents,
          shippingCents,
          taxCents,
          totalCents,
          JSON.stringify(input.shippingAddress),
          cart.applied_coupon_code,
          idempotencyKey,
        ]
      );
      const order = orderRes.rows[0];

      await client.query(
        `INSERT INTO order_status_history (order_id, from_status, to_status, changed_by, reason)
         VALUES ($1, NULL, 'RESERVED', $2, 'Checkout reservation created')`,
        [order.id, customerId]
      );

      // 5. Create Order Items & Commissions
      for (const item of itemsRes.rows) {
        const lineTotal = Number(item.price_cents) * item.qty;
        const oiRes = await client.query<{ id: string }>(
          `INSERT INTO order_items (order_id, seller_id, variant_id, sku, title, qty, unit_price_cents, line_total_cents)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           RETURNING id`,
          [
            order.id,
            item.seller_id,
            item.variant_id,
            item.sku,
            `${item.product_title} (${item.variant_title})`,
            item.qty,
            item.price_cents,
            lineTotal,
          ]
        );

        const commissionCents = Math.floor((lineTotal * item.commission_rate_bps) / 10000);
        const netSellerCents = lineTotal - commissionCents;
        await client.query(
          `INSERT INTO commissions (order_item_id, seller_id, gross_cents, commission_rate_bps, commission_cents, net_seller_cents)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [oiRes.rows[0].id, item.seller_id, lineTotal, item.commission_rate_bps, commissionCents, netSellerCents]
        );
      }

      // 6. Concurrency-safe Inventory Reservation (SELECT ... FOR UPDATE)
      await reserveForOrder(
        client,
        order.id,
        itemsRes.rows.map((r) => ({ variantId: r.variant_id, qty: r.qty })),
        customerId
      );

      // 7. Record coupon redemption
      if (appliedCouponId) {
        await client.query(
          `INSERT INTO coupon_redemptions (coupon_id, user_id, order_id) VALUES ($1, $2, $3)`,
          [appliedCouponId, customerId, order.id]
        );
        await client.query(
          `UPDATE coupons SET redemption_count = redemption_count + 1 WHERE id = $1`,
          [appliedCouponId]
        );
      }

      // 8. Create pending payment record
      await client.query(
        `INSERT INTO payments (order_id, provider, amount_cents, currency, status)
         VALUES ($1, 'sandbox_pay', $2, 'USD', 'PENDING')`,
        [order.id, totalCents]
      );

      // 9. Clear cart
      await client.query(`DELETE FROM cart_items WHERE cart_id = $1`, [cart.id]);
      await client.query(`UPDATE carts SET applied_coupon_code = NULL, updated_at = NOW() WHERE id = $1`, [
        cart.id,
      ]);

      return { deduplicated: false, order };
    });

    res.status(result.deduplicated ? 200 : 201).json({
      success: true,
      data: result,
      requestId: req.requestId,
    });
  } catch (err) {
    next(err);
  }
});

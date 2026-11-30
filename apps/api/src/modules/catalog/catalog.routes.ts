import { Router } from 'express';
import { z } from 'zod';
import { query } from '../../config/db.js';
import { authenticate, requireRoles } from '../../middleware/auth.js';
import { ForbiddenError, NotFoundError } from '../../utils/errors.js';

export const catalogRouter = Router();
export const sellerCatalogRouter = Router();

const listProductsQuerySchema = z.object({
  q: z.string().max(120).optional(),
  category: z.string().max(120).optional(),
  minPrice: z.coerce.number().int().nonnegative().optional(),
  maxPrice: z.coerce.number().int().nonnegative().optional(),
  sort: z.enum(['newest', 'price_asc', 'price_desc']).default('newest'),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

const createProductSchema = z.object({
  categoryId: z.string().uuid().optional(),
  title: z.string().min(2).max(255).trim(),
  description: z.string().min(5).max(5000).trim(),
  brand: z.string().max(120).trim().optional(),
  status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']).default('ACTIVE'),
  imageUrl: z.string().url().optional(),
});

const createVariantSchema = z.object({
  sku: z.string().min(2).max(100).trim(),
  title: z.string().min(1).max(150).trim(),
  priceCents: z.number().int().nonnegative(),
  compareAtPriceCents: z.number().int().nonnegative().optional(),
  attributes: z.record(z.string()).default({}),
});

const createReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(2000).optional(),
});

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');
}

// Public categories
catalogRouter.get('/categories', async (req, res, next) => {
  try {
    const result = await query(`SELECT id, name, slug, parent_id FROM categories ORDER BY name ASC`);
    res.status(200).json({ success: true, data: result.rows, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

// Public product search, filter, sort, paginate
catalogRouter.get('/products', async (req, res, next) => {
  try {
    const params = listProductsQuerySchema.parse(req.query);
    const offset = (params.page - 1) * params.limit;

    const conditions: string[] = [`p.status = 'ACTIVE'`, `s.status = 'APPROVED'`];
    const values: unknown[] = [];

    if (params.q) {
      values.push(`%${params.q}%`);
      conditions.push(`(p.title ILIKE $${values.length} OR p.description ILIKE $${values.length} OR p.brand ILIKE $${values.length})`);
    }
    if (params.category) {
      values.push(params.category);
      conditions.push(`c.slug = $${values.length}`);
    }
    if (params.minPrice !== undefined) {
      values.push(params.minPrice);
      conditions.push(`pv_min.min_price_cents >= $${values.length}`);
    }
    if (params.maxPrice !== undefined) {
      values.push(params.maxPrice);
      conditions.push(`pv_min.min_price_cents <= $${values.length}`);
    }

    const whereClause = conditions.join(' AND ');
    const orderBy =
      params.sort === 'price_asc'
        ? 'pv_min.min_price_cents ASC NULLS LAST'
        : params.sort === 'price_desc'
          ? 'pv_min.min_price_cents DESC NULLS LAST'
          : 'p.created_at DESC';

    const countRes = await query<{ total: string }>(
      `SELECT COUNT(DISTINCT p.id) AS total
       FROM products p
       JOIN sellers s ON s.id = p.seller_id
       LEFT JOIN categories c ON c.id = p.category_id
       LEFT JOIN (
         SELECT product_id, MIN(price_cents) AS min_price_cents
         FROM product_variants WHERE is_active = TRUE
         GROUP BY product_id
       ) pv_min ON pv_min.product_id = p.id
       WHERE ${whereClause}`,
      values
    );

    values.push(params.limit, offset);
    const itemsRes = await query(
      `SELECT p.id, p.title, p.slug, p.brand, p.image_url, p.created_at,
              s.business_name AS seller_name, s.slug AS seller_slug,
              c.name AS category_name, c.slug AS category_slug,
              pv_min.min_price_cents,
              COALESCE(inv_sum.available_qty, 0)::int AS available_qty
       FROM products p
       JOIN sellers s ON s.id = p.seller_id
       LEFT JOIN categories c ON c.id = p.category_id
       LEFT JOIN (
         SELECT product_id, MIN(price_cents) AS min_price_cents
         FROM product_variants WHERE is_active = TRUE
         GROUP BY product_id
       ) pv_min ON pv_min.product_id = p.id
       LEFT JOIN (
         SELECT pv.product_id, SUM(i.on_hand_qty - i.reserved_qty) AS available_qty
         FROM product_variants pv
         JOIN inventory i ON i.variant_id = pv.id
         GROUP BY pv.product_id
       ) inv_sum ON inv_sum.product_id = p.id
       WHERE ${whereClause}
       ORDER BY ${orderBy}
       LIMIT $${values.length - 1} OFFSET $${values.length}`,
      values
    );

    const total = Number(countRes.rows[0]?.total ?? 0);
    res.status(200).json({
      success: true,
      data: {
        items: itemsRes.rows,
        pagination: {
          page: params.page,
          limit: params.limit,
          total,
          totalPages: Math.ceil(total / params.limit),
        },
      },
      requestId: req.requestId,
    });
  } catch (err) {
    next(err);
  }
});

// Public product details
catalogRouter.get('/products/:slug', async (req, res, next) => {
  try {
    const prodRes = await query(
      `SELECT p.*, s.business_name AS seller_name, s.slug AS seller_slug,
              c.name AS category_name, c.slug AS category_slug
       FROM products p
       JOIN sellers s ON s.id = p.seller_id
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.slug = $1 AND p.status = 'ACTIVE'`,
      [req.params.slug]
    );
    const product = prodRes.rows[0];
    if (!product) throw new NotFoundError('Product not found');

    const variantsRes = await query(
      `SELECT pv.*, COALESCE(SUM(i.on_hand_qty - i.reserved_qty), 0)::int AS available_qty
       FROM product_variants pv
       LEFT JOIN inventory i ON i.variant_id = pv.id
       WHERE pv.product_id = $1 AND pv.is_active = TRUE
       GROUP BY pv.id
       ORDER BY pv.price_cents ASC`,
      [product.id]
    );

    const reviewsRes = await query(
      `SELECT r.id, r.rating, r.comment, r.created_at, u.full_name AS author_name
       FROM reviews r
       JOIN users u ON u.id = r.customer_id
       WHERE r.product_id = $1
       ORDER BY r.created_at DESC
       LIMIT 20`,
      [product.id]
    );

    res.status(200).json({
      success: true,
      data: {
        ...product,
        variants: variantsRes.rows,
        reviews: reviewsRes.rows,
      },
      requestId: req.requestId,
    });
  } catch (err) {
    next(err);
  }
});

// Authenticated review submission
catalogRouter.post('/products/:id/reviews', authenticate, async (req, res, next) => {
  try {
    const input = createReviewSchema.parse(req.body);
    const resDb = await query(
      `INSERT INTO reviews (product_id, customer_id, rating, comment)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (product_id, customer_id)
       DO UPDATE SET rating = EXCLUDED.rating, comment = EXCLUDED.comment
       RETURNING id, rating, comment, created_at`,
      [req.params.id, req.user!.userId, input.rating, input.comment ?? null]
    );
    res.status(201).json({ success: true, data: resDb.rows[0], requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// SELLER ISOLATED CATALOG ROUTES
// ============================================================================
sellerCatalogRouter.use(authenticate, requireRoles('seller'));

async function getApprovedSellerId(userId: string): Promise<string> {
  const res = await query<{ id: string; status: string }>(
    `SELECT id, status FROM sellers WHERE user_id = $1`,
    [userId]
  );
  const seller = res.rows[0];
  if (!seller) throw new ForbiddenError('Seller profile required');
  if (seller.status !== 'APPROVED') {
    throw new ForbiddenError(`Seller account is ${seller.status}; approval required`);
  }
  return seller.id;
}

sellerCatalogRouter.get('/products', async (req, res, next) => {
  try {
    const sellerId = await getApprovedSellerId(req.user!.userId);
    const rows = await query(
      `SELECT p.*, COUNT(pv.id)::int AS variant_count
       FROM products p
       LEFT JOIN product_variants pv ON pv.product_id = p.id
       WHERE p.seller_id = $1
       GROUP BY p.id
       ORDER BY p.created_at DESC`,
      [sellerId]
    );
    res.status(200).json({ success: true, data: rows.rows, requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

sellerCatalogRouter.post('/products', async (req, res, next) => {
  try {
    const sellerId = await getApprovedSellerId(req.user!.userId);
    const input = createProductSchema.parse(req.body);
    const slug = `${slugify(input.title)}-${Date.now().toString(36)}`;

    const resDb = await query(
      `INSERT INTO products (seller_id, category_id, title, slug, description, brand, status, image_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        sellerId,
        input.categoryId ?? null,
        input.title,
        slug,
        input.description,
        input.brand ?? null,
        input.status,
        input.imageUrl ?? null,
      ]
    );
    res.status(201).json({ success: true, data: resDb.rows[0], requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

sellerCatalogRouter.patch('/products/:id', async (req, res, next) => {
  try {
    const sellerId = await getApprovedSellerId(req.user!.userId);
    const input = createProductSchema.partial().parse(req.body);

    const resDb = await query(
      `UPDATE products
       SET title = COALESCE($1, title),
           description = COALESCE($2, description),
           brand = COALESCE($3, brand),
           status = COALESCE($4, status),
           image_url = COALESCE($5, image_url),
           updated_at = NOW()
       WHERE id = $6 AND seller_id = $7
       RETURNING *`,
      [
        input.title ?? null,
        input.description ?? null,
        input.brand ?? null,
        input.status ?? null,
        input.imageUrl ?? null,
        req.params.id,
        sellerId,
      ]
    );
    if (!resDb.rows[0]) {
      throw new NotFoundError('Product not found for this seller');
    }
    res.status(200).json({ success: true, data: resDb.rows[0], requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

sellerCatalogRouter.post('/products/:id/variants', async (req, res, next) => {
  try {
    const sellerId = await getApprovedSellerId(req.user!.userId);
    const input = createVariantSchema.parse(req.body);

    const prod = await query<{ id: string }>(
      `SELECT id FROM products WHERE id = $1 AND seller_id = $2`,
      [req.params.id, sellerId]
    );
    if (!prod.rows[0]) {
      throw new NotFoundError('Product not found for this seller');
    }

    const resDb = await query(
      `INSERT INTO product_variants (product_id, sku, title, price_cents, compare_at_price_cents, attributes)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        req.params.id,
        input.sku,
        input.title,
        input.priceCents,
        input.compareAtPriceCents ?? null,
        JSON.stringify(input.attributes),
      ]
    );
    res.status(201).json({ success: true, data: resDb.rows[0], requestId: req.requestId });
  } catch (err) {
    next(err);
  }
});

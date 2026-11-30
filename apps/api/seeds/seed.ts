import bcrypt from 'bcryptjs';
import { pool, withTransaction } from '../src/config/db.js';
import { logger } from '../src/config/logger.js';

async function seed() {
  logger.info('Starting MarketSphere database seed...');
  const passwordHash = await bcrypt.hash('Password123!', 10);

  await withTransaction(async (client) => {
    // 1. Roles
    const roleNames = [
      { name: 'customer', description: 'Marketplace shopper' },
      { name: 'seller', description: 'Third-party vendor' },
      { name: 'warehouse_operator', description: 'Fulfillment and stock operator' },
      { name: 'support_agent', description: 'Customer support and disputes' },
      { name: 'admin', description: 'Marketplace administrator' },
    ];

    const roleIds: Record<string, string> = {};
    for (const r of roleNames) {
      const res = await client.query<{ id: string }>(
        `INSERT INTO roles (name, description)
         VALUES ($1, $2)
         ON CONFLICT (name) DO UPDATE SET description = EXCLUDED.description
         RETURNING id`,
        [r.name, r.description]
      );
      roleIds[r.name] = res.rows[0].id;
    }

    // 2. Users
    const users = [
      { email: 'admin@marketsphere.local', fullName: 'Platform Admin', role: 'admin' },
      { email: 'seller1@marketsphere.local', fullName: 'TechNova Owner', role: 'seller' },
      { email: 'seller2@marketsphere.local', fullName: 'UrbanCraft Owner', role: 'seller' },
      { email: 'warehouse@marketsphere.local', fullName: 'Alex Warehouse', role: 'warehouse_operator' },
      { email: 'support@marketsphere.local', fullName: 'Sam Support', role: 'support_agent' },
      { email: 'customer@marketsphere.local', fullName: 'Jordan Customer', role: 'customer' },
      { email: 'customer2@marketsphere.local', fullName: 'Taylor Shopper', role: 'customer' },
    ];

    const userIds: Record<string, string> = {};
    for (const u of users) {
      const res = await client.query<{ id: string }>(
        `INSERT INTO users (email, password_hash, full_name)
         VALUES ($1, $2, $3)
         ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
         RETURNING id`,
        [u.email, passwordHash, u.fullName]
      );
      userIds[u.email] = res.rows[0].id;

      await client.query(
        `INSERT INTO user_roles (user_id, role_id)
         VALUES ($1, $2)
         ON CONFLICT DO NOTHING`,
        [res.rows[0].id, roleIds[u.role]]
      );
    }

    // 3. Sellers
    const sellers = [
      {
        userEmail: 'seller1@marketsphere.local',
        businessName: 'TechNova Store',
        slug: 'technova-store',
        status: 'APPROVED',
        rateBps: 1000,
      },
      {
        userEmail: 'seller2@marketsphere.local',
        businessName: 'UrbanCraft Goods',
        slug: 'urbancraft-goods',
        status: 'APPROVED',
        rateBps: 1200,
      },
    ];

    const sellerIds: Record<string, string> = {};
    for (const s of sellers) {
      const res = await client.query<{ id: string }>(
        `INSERT INTO sellers (user_id, business_name, slug, status, commission_rate_bps)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (slug) DO UPDATE SET status = EXCLUDED.status
         RETURNING id`,
        [userIds[s.userEmail], s.businessName, s.slug, s.status, s.rateBps]
      );
      sellerIds[s.slug] = res.rows[0].id;

      await client.query(
        `INSERT INTO seller_profiles (seller_id, description, support_email)
         VALUES ($1, $2, $3)
         ON CONFLICT (seller_id) DO NOTHING`,
        [res.rows[0].id, `${s.businessName} official storefront`, s.userEmail]
      );
    }

    // 4. Categories
    const categories = [
      { name: 'Electronics', slug: 'electronics' },
      { name: 'Home & Living', slug: 'home-living' },
      { name: 'Accessories', slug: 'accessories' },
    ];
    const catIds: Record<string, string> = {};
    for (const c of categories) {
      const res = await client.query<{ id: string }>(
        `INSERT INTO categories (name, slug)
         VALUES ($1, $2)
         ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
         RETURNING id`,
        [c.name, c.slug]
      );
      catIds[c.slug] = res.rows[0].id;
    }

    // 5. Warehouses
    const whRes = await client.query<{ id: string }>(
      `INSERT INTO warehouses (code, name, city, country)
       VALUES ('WH-EAST', 'East Coast Fulfillment Center', 'Newark', 'US')
       ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`
    );
    const warehouseId = whRes.rows[0].id;

    // 6. Products, Variants & Inventory
    const catalog = [
      {
        sellerSlug: 'technova-store',
        catSlug: 'electronics',
        title: 'Noise-Canceling Wireless Headphones',
        slug: 'noise-canceling-wireless-headphones',
        description: 'Studio-grade ANC headphones with 40-hour battery life and USB-C fast charging.',
        brand: 'TechNova',
        imageUrl: '/images/products/headphones.jpg',
        sku: 'TN-ANC-BLK-01',
        variantTitle: 'Matte Black',
        priceCents: 19900,
        qty: 25,
      },
      {
        sellerSlug: 'technova-store',
        catSlug: 'electronics',
        title: 'Mechanical Keyboard 75%',
        slug: 'mechanical-keyboard-75',
        description: 'Hot-swappable aluminum mechanical keyboard with tactile switches.',
        brand: 'TechNova',
        imageUrl: '/images/products/keyboard.jpg',
        sku: 'TN-KB75-GRY-01',
        variantTitle: 'Space Gray / Tactile',
        priceCents: 12900,
        qty: 15,
      },
      {
        sellerSlug: 'urbancraft-goods',
        catSlug: 'home-living',
        title: 'Ceramic Pour-Over Coffee Set',
        slug: 'ceramic-pour-over-coffee-set',
        description: 'Hand-glazed stoneware dripper and carafe for specialty coffee.',
        brand: 'UrbanCraft',
        imageUrl: '/images/products/coffee-set.jpg',
        sku: 'UC-COF-WHT-01',
        variantTitle: 'Matte White',
        priceCents: 5400,
        qty: 10,
      },
      {
        sellerSlug: 'urbancraft-goods',
        catSlug: 'accessories',
        title: 'Limited Edition Leather Laptop Sleeve',
        slug: 'limited-leather-laptop-sleeve',
        description: 'Full-grain vegetable-tanned sleeve for 14-inch laptops.',
        brand: 'UrbanCraft',
        imageUrl: '/images/products/laptop-sleeve.jpg',
        sku: 'UC-SLV-BRN-14',
        variantTitle: 'Chestnut 14"',
        priceCents: 7900,
        qty: 1, // Ideal for testing last-item concurrent checkout!
      },
    ];

    for (const item of catalog) {
      const prodRes = await client.query<{ id: string }>(
        `INSERT INTO products (seller_id, category_id, title, slug, description, brand, image_url, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'ACTIVE')
         ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, image_url = EXCLUDED.image_url
         RETURNING id`,
        [sellerIds[item.sellerSlug], catIds[item.catSlug], item.title, item.slug, item.description, item.brand, item.imageUrl]
      );

      const varRes = await client.query<{ id: string }>(
        `INSERT INTO product_variants (product_id, sku, title, price_cents, currency)
         VALUES ($1, $2, $3, $4, 'USD')
         ON CONFLICT (sku) DO UPDATE SET price_cents = EXCLUDED.price_cents
         RETURNING id`,
        [prodRes.rows[0].id, item.sku, item.variantTitle, item.priceCents]
      );

      const invRes = await client.query<{ id: string }>(
        `INSERT INTO inventory (variant_id, warehouse_id, on_hand_qty, reserved_qty)
         VALUES ($1, $2, $3, 0)
         ON CONFLICT (variant_id, warehouse_id) DO NOTHING
         RETURNING id`,
        [varRes.rows[0].id, warehouseId, item.qty]
      );

      if (invRes.rows[0]) {
        await client.query(
          `INSERT INTO stock_ledger (inventory_id, movement_type, qty_delta, idempotency_key, note)
           VALUES ($1, 'RECEIVE', $2, $3, 'Initial seed stock')
           ON CONFLICT (idempotency_key) DO NOTHING`,
          [invRes.rows[0].id, item.qty, `seed:${item.sku}`]
        );
      }
    }

    // 7. Discount & Coupon
    const discRes = await client.query<{ id: string }>(
      `INSERT INTO discounts (name, discount_type, value, min_subtotal_cents, max_discount_cents, starts_at, ends_at)
       VALUES ('Welcome 10% Off', 'PERCENTAGE', 10, 2000, 5000, NOW() - INTERVAL '1 day', NOW() + INTERVAL '365 days')
       RETURNING id`
    );

    await client.query(
      `INSERT INTO coupons (discount_id, code, max_redemptions, per_user_limit)
       VALUES ($1, 'WELCOME10', 1000, 1)
       ON CONFLICT (code) DO NOTHING`,
      [discRes.rows[0].id]
    );
  });

  logger.info('MarketSphere database seed completed successfully.');
}

seed()
  .catch((err) => {
    logger.error({ err }, 'Database seed failed');
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
  });

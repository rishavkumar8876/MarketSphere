import { chromium } from 'playwright';

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
const API_DOCS_URL = 'http://localhost:4000/docs';

async function pause(ms = 1200) {
  await new Promise((r) => setTimeout(r, ms));
}

async function runDemo() {
  let browser;
  try {
    browser = await chromium.launch({
      channel: 'chrome',
      headless: false,
      slowMo: 550,
      args: ['--start-maximized'],
    });
  } catch {
    browser = await chromium.launch({
      headless: false,
      slowMo: 550,
    });
  }

  const context = await browser.newContext({ viewport: null });
  const page = await context.newPage();

  try {
    // 1. Storefront Homepage
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await pause(1500);
    await page.evaluate(() => window.scrollBy({ top: 450, behavior: 'smooth' }));
    await pause(1500);
    await page.evaluate(() => window.scrollBy({ top: 550, behavior: 'smooth' }));
    await pause(1500);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
    await pause(1000);

    // 2. Wishlist & Quick View Modal
    const wishlistBtn = page.getByRole('button', { name: 'Save to wishlist' }).first();
    await wishlistBtn.click();
    await pause(800);

    const quickViewBtn = page.getByRole('button', { name: 'Quick view' }).first();
    await quickViewBtn.click();
    await pause(1800);
    await page.getByRole('button', { name: 'Close quick view' }).click();
    await pause(800);

    // 3. Live Search Autocomplete & Catalog Filters
    const searchInput = page.getByPlaceholder(/Search MarketSphere/i);
    await searchInput.fill('keyboard');
    await pause(1400);
    await searchInput.press('Enter');
    await page.waitForURL(/\/products/);
    await pause(1500);

    // Clear filters & open Headphones
    const clearBtn = page.getByRole('button', { name: 'Clear all' });
    if (await clearBtn.isVisible()) {
      await clearBtn.click();
      await pause(1000);
    }

    // 4. Customer Login -> Add to Cart -> Coupon -> Checkout -> Orders
    await page.getByRole('link', { name: /Account & Lists/i }).click();
    await page.waitForURL(/\/login/);
    await page.getByPlaceholder('customer@marketsphere.local').fill('customer@marketsphere.local');
    await page.locator('input[type="password"]').fill('Password123!');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL(/\/products/);
    await pause(1200);

    await page.getByText('Noise-Canceling Wireless Headphones').first().click();
    await page.waitForURL(/\/products\/noise-canceling-wireless-headphones/);
    await pause(1200);
    await page.getByRole('button', { name: 'Add to Cart' }).click();
    await pause(1200);

    await page.getByRole('link', { name: /Cart/i }).click();
    await page.waitForURL(/\/cart/);
    await pause(1200);
    await page.getByRole('button', { name: 'Increase quantity' }).first().click();
    await pause(1000);
    await page.getByRole('button', { name: /Use WELCOME10/i }).click();
    await pause(1000);
    await page.getByRole('button', { name: 'Proceed to Checkout' }).click();
    await page.waitForURL(/\/orders/);
    await pause(2200);

    // 5. Seller Central
    await page.getByRole('button', { name: 'Sign Out' }).click();
    await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
    await page.getByPlaceholder('customer@marketsphere.local').fill('seller1@marketsphere.local');
    await page.locator('input[type="password"]').fill('Password123!');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL(/\/products/);
    await page.getByRole('link', { name: 'Seller Central' }).click();
    await page.waitForURL(/\/seller/);
    await pause(2000);

    // 6. Warehouse Operations
    await page.getByRole('button', { name: 'Sign Out' }).click();
    await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
    await page.getByPlaceholder('customer@marketsphere.local').fill('warehouse@marketsphere.local');
    await page.locator('input[type="password"]').fill('Password123!');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL(/\/products/);
    await page.getByRole('link', { name: 'Warehouse' }).click();
    await page.waitForURL(/\/warehouse/);
    await pause(2000);

    // 7. Marketplace Admin
    await page.getByRole('button', { name: 'Sign Out' }).click();
    await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
    await page.getByPlaceholder('customer@marketsphere.local').fill('admin@marketsphere.local');
    await page.locator('input[type="password"]').fill('Password123!');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL(/\/products/);
    await page.getByRole('link', { name: 'Admin' }).click();
    await page.waitForURL(/\/admin/);
    await pause(2000);

    // 8. Swagger API Docs
    await page.goto(API_DOCS_URL, { waitUntil: 'networkidle' });
    await pause(2500);
  } finally {
    await browser.close();
  }
}

runDemo().catch((err) => {
  console.error('Demo walkthrough failed:', err);
  process.exit(1);
});

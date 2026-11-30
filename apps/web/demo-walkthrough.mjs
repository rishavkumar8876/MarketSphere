import { chromium } from 'playwright';

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
const API_DOCS_URL = 'http://localhost:4000/docs';
const MAILPIT_URL = 'http://localhost:8025';

async function pause(ms = 1400) {
  await new Promise((r) => setTimeout(r, ms));
}

async function loginAs(page, email, password = 'Password123!') {
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
  await page.getByPlaceholder('customer@marketsphere.local').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await page.waitForURL(/\/products/);
  await pause(1000);
}

async function runDemo() {
  let browser;
  try {
    browser = await chromium.launch({
      channel: 'chrome',
      headless: false,
      slowMo: 650,
      args: ['--start-maximized'],
    });
  } catch {
    browser = await chromium.launch({ headless: false, slowMo: 650 });
  }

  const context = await browser.newContext({ viewport: null });
  const page = await context.newPage();

  try {
    // 1. Storefront Homepage: Carousel, Categories, Deals, Recommendations, Wishlist, Quick View
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await pause(1500);
    await page.getByRole('button', { name: 'Next banner' }).click();
    await pause(1200);
    await page.getByRole('button', { name: 'Previous banner' }).click();
    await pause(1000);

    await page.evaluate(() => window.scrollBy({ top: 480, behavior: 'smooth' }));
    await pause(1500);
    await page.evaluate(() => window.scrollBy({ top: 580, behavior: 'smooth' }));
    await pause(1500);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
    await pause(1000);

    // Wishlist & Quick View Modal
    await page.getByRole('button', { name: 'Save to wishlist' }).first().click();
    await pause(800);
    await page.getByRole('button', { name: 'Quick view' }).first().click();
    await pause(1800);
    await page.getByRole('button', { name: 'Close quick view' }).click();
    await pause(800);

    // 2. Live Search Autocomplete & Catalog Filters
    const searchInput = page.getByPlaceholder(/Search MarketSphere/i);
    await searchInput.fill('keyboard');
    await pause(1500);
    await searchInput.press('Enter');
    await page.waitForURL(/\/products/);
    await pause(1500);

    const clearBtn = page.getByRole('button', { name: 'Clear all' });
    if (await clearBtn.isVisible()) {
      await clearBtn.click();
      await pause(1000);
    }

    await page.getByRole('button', { name: 'Electronics', exact: true }).click();
    await pause(1000);
    await page.getByRole('button', { name: '$75 to $150' }).click();
    await pause(1000);
    await page.getByRole('button', { name: 'Clear all' }).click();
    await pause(1000);

    // 3. Customer Sign-In -> Product Detail + Review -> Cart + Coupon -> Checkout -> Orders
    await loginAs(page, 'customer@marketsphere.local');

    await page.getByText('Noise-Canceling Wireless Headphones').first().click();
    await page.waitForURL(/\/products\/noise-canceling-wireless-headphones/);
    await pause(1500);

    // Submit a customer review
    await page.getByPlaceholder(/Share your experience/i).fill('Crystal clear ANC and super comfortable earcups!');
    await page.getByRole('button', { name: 'Submit Review' }).click();
    await pause(1200);

    // Add to Cart
    await page.getByRole('button', { name: 'Add to Cart' }).click();
    await pause(1200);

    // Open Cart, increment qty, apply WELCOME10, Checkout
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

    // 4. Seller Central: Analytics + Create Product
    await page.getByRole('button', { name: 'Sign Out' }).click();
    await loginAs(page, 'seller1@marketsphere.local');
    await page.getByRole('link', { name: 'Seller Central', exact: true }).click();
    await page.waitForURL(/\/seller/);
    await pause(1500);

    await page.getByPlaceholder('Product title').fill(`USB-C GaN Charger ${Date.now().toString().slice(-4)}`);
    await page.getByPlaceholder('Product description').fill('Compact 65W GaN fast charger with dual USB-C ports.');
    await page.getByRole('button', { name: 'Create Product' }).click();
    await pause(2000);

    // 5. Warehouse Operations: Inventory + Reservation Expiry Sweep
    await page.getByRole('button', { name: 'Sign Out' }).click();
    await loginAs(page, 'warehouse@marketsphere.local');
    await page.getByRole('link', { name: 'Warehouse', exact: true }).click();
    await page.waitForURL(/\/warehouse/);
    await pause(1500);
    await page.getByRole('button', { name: 'Run Reservation Expiry Sweep' }).click();
    await pause(1800);

    // 6. Support & Returns Desk
    await page.getByRole('button', { name: 'Sign Out' }).click();
    await loginAs(page, 'support@marketsphere.local');
    await page.getByRole('link', { name: 'Support', exact: true }).click();
    await page.waitForURL(/\/support/);
    await pause(2000);

    // 7. Marketplace Admin: Analytics, Run Settlements & Seller Management
    await page.getByRole('button', { name: 'Sign Out' }).click();
    await loginAs(page, 'admin@marketsphere.local');
    await page.getByRole('link', { name: 'Admin', exact: true }).click();
    await page.waitForURL(/\/admin/);
    await pause(1500);
    await page.getByRole('button', { name: 'Run Seller Settlements' }).click();
    await pause(1800);

    // 8. Swagger API Docs & Mailpit Email Sandbox
    await page.goto(API_DOCS_URL, { waitUntil: 'networkidle' });
    await pause(2000);
    await page.goto(MAILPIT_URL, { waitUntil: 'networkidle' });
    await pause(2000);
  } finally {
    await browser.close();
  }
}

runDemo().catch((err) => {
  console.error('Demo walkthrough failed:', err);
  process.exit(1);
});

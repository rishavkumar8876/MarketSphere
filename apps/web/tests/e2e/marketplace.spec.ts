import { test, expect } from '@playwright/test';

test.describe('MarketSphere Storefront & Role Guards', () => {
  test('homepage renders and navigates to catalog', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Upgrade Your Tech Workspace')).toBeVisible();
    await page.getByRole('link', { name: 'Browse All Deals' }).click();
    await expect(page).toHaveURL(/\/products/);
  });

  test('unauthenticated user is blocked from Seller Portal', async ({ page }) => {
    await page.goto('/seller');
    await expect(page.getByText('Authentication Required')).toBeVisible();
  });
});

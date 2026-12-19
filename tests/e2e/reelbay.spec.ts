import { expect, test } from '@playwright/test';

test.describe('ReelBay E2E Suite', () => {
  test('homepage renders carousels, navigation, and TMDB attribution', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Trending Now/i })).toBeVisible();
    await expect(page.getByText(/This product uses the TMDB API/i)).toBeVisible();
  });

  test('calendar route renders airing and upcoming sections', async ({ page }) => {
    await page.goto('/calendar');
    await expect(page.getByRole('heading', { name: /Release & TV Airing Calendar/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /On The Air This Week/i })).toBeVisible();
  });

  test('movie watch page supports server switching and failure recovery', async ({ page }) => {
    await page.goto('/search?q=Botanical');
    await page.getByRole('link', { name: /Botanical Bloom/i }).first().click();
    await page.getByRole('link', { name: /Watch Now/i }).click();

    await expect(page.getByText(/Configured Servers/i)).toBeVisible();
    await page.getByRole('button', { name: /AWS CloudFront Edge/i }).click();
    await expect(page.getByText(/Playback Interrupted/i)).toBeVisible();
  });

  test('admin can sign in and access providers health sweep', async ({ page }) => {
    await page.goto('/login');
    await page.getByPlaceholder('you@example.com').fill('admin@reelbay.local');
    await page.getByPlaceholder('••••••••').fill('Admin@123456');
    await page.getByRole('button', { name: 'Sign In' }).click();

    await expect(page).toHaveURL(/\/admin/);
    await page.getByRole('link', { name: /Providers & Sources/i }).click();
    await expect(page.getByRole('button', { name: /Run Health Sweep Now/i })).toBeVisible();
  });
});

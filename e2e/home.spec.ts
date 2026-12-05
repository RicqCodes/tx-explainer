import { test, expect, REPLAYS } from './fixtures';

test.describe('home', () => {
  test('renders with no console errors or failed requests', async ({ page, problems }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('#hash')).toBeVisible();
    await expect(page.getByRole('region', { name: /Example replay/ })).toBeVisible();
    await expect(page.locator('#how')).toBeAttached();
    await expect(page.locator('#examples')).toBeAttached();
    await page.waitForLoadState('networkidle');
    expect(problems).toEqual([]);
  });

  test('header nav anchors scroll to their sections', async ({ page }) => {
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'Main' });
    await nav.getByRole('link', { name: 'Examples' }).click();
    await expect(page).toHaveURL(/\/#examples$/);
    await expect(page.locator('#examples h2')).toBeInViewport();
    await page.evaluate(() => window.scrollTo(0, 0));
    await nav.getByRole('link', { name: 'How it works' }).click();
    await expect(page).toHaveURL(/\/#how$/);
    await expect(page.locator('#how h2')).toBeInViewport();
  });

  test('GitHub link opens in a new tab safely', async ({ page }) => {
    await page.goto('/');
    const gh = page.locator('header.site a.gh');
    await expect(gh).toHaveAttribute('target', '_blank');
    await expect(gh).toHaveAttribute('rel', /noopener/);
    await expect(gh).toHaveAttribute('href', /^https:\/\/github\.com\//);
  });

  test('every Try chip opens a replay with an h1', async ({ page }) => {
    await page.goto('/');
    const hrefs = await page.locator('.try-chip').evaluateAll((els) => els.map((e) => e.getAttribute('href')!));
    expect(hrefs.length).toBeGreaterThanOrEqual(1);
    for (const href of hrefs) {
      await page.goto(href);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('h1')).not.toBeEmpty();
    }
  });

  test('every example card and list link opens a replay with an h1', async ({ page }) => {
    await page.goto('/');
    const hrefs = await page.locator('#examples a[href^="/replay/"]').evaluateAll((els) => els.map((e) => e.getAttribute('href')!));
    expect(hrefs.length).toBe(REPLAYS.length);
    expect(new Set(hrefs).size).toBe(REPLAYS.length);
    for (const href of hrefs) {
      const res = await page.goto(href);
      expect(res?.status(), href).toBe(200);
      await expect(page.locator('h1'), href).toHaveCount(1);
      await expect(page.locator('h1'), href).not.toBeEmpty();
    }
  });

  test('clicking an example card navigates client-side to its replay', async ({ page }) => {
    await page.goto('/');
    await page.locator('#examples a.card').first().click();
    await expect(page).toHaveURL(/\/replay\//);
    await expect(page.locator('h1')).toBeVisible();
  });
});

import { test, expect, openReplay, skipToAnswer } from './fixtures';

const overflow = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test.describe('mobile layout', () => {
  test('home has no horizontal overflow and shows only the GitHub icon in the header', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toBeVisible();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    const links = page.locator('header.site nav a:visible');
    await expect(links).toHaveCount(1);
    await expect(links.first()).toHaveClass(/gh/);
    await expect(page.locator('header.site nav a.gh span')).toBeHidden();
    await expect(page.locator('header.site .status-pill')).toBeHidden();
  });

  for (const name of ['exploit', 'bybit', 'liquidation-x3']) {
    test(`/replay/${name} has no horizontal overflow, including the answer`, async ({ page }) => {
      await openReplay(page, name);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      await skipToAnswer(page);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
    });
  }
});

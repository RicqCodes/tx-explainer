import type { Page } from '@playwright/test';
import { test, expect, REPLAYS, skipToAnswer } from './fixtures';

async function significantParties(page: Page, side: 'loss' | 'gain'): Promise<number> {
  const texts = await page.locator(`.party.${side} .party-net`).allTextContents();
  return texts.filter((t) => {
    const m = /\$([\d.,]+)\s*([KMBT]?)/.exec(t);
    if (!m) return false;
    return m[2] !== '' || parseFloat(m[1]!.replace(/,/g, '')) >= 0.5;
  }).length;
}

test.describe('replay pages', () => {
  for (const name of REPLAYS) {
    test(`${name} loads cleanly and skip shows the answer`, async ({ page, problems }) => {
      const res = await page.goto(`/replay/${name}`);
      expect(res?.status()).toBe(200);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('.verdict')).toHaveCount(0);
      await skipToAnswer(page);
      await expect(page.locator('.verdict .headline')).not.toHaveText(/^\s*$/);

      // The map only draws parties with a net of at least $0.50, so a near-zero swap rightly has none.
      const losers = await significantParties(page, 'loss');
      const gainers = await significantParties(page, 'gain');
      if (losers > 0 && gainers > 0) {
        await expect(page.locator('.verdict .flowmap')).toHaveCount(1);
        expect(await page.locator('.verdict .fnode').count()).toBeGreaterThanOrEqual(2);
      }
      await page.waitForLoadState('networkidle');
      expect(problems).toEqual([]);
    });
  }

  test('unknown replay returns 404', async ({ page }) => {
    const res = await page.goto('/replay/does-not-exist');
    expect(res?.status()).toBe(404);
  });
});

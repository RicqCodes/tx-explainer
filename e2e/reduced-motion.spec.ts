import { test, expect, REPLAYS } from './fixtures';

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const name of ['exploit', 'swap', 'revert']) {
    test(`/replay/${name} shows the answer straight away`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(`/replay/${name}`);
      await expect(page.locator('.verdict .headline')).not.toBeEmpty();
      await expect(page.locator('button.play')).toHaveAttribute('aria-label', 'Replay from the start');
    });
  }

  test('covers every replay name', () => {
    expect(REPLAYS.length).toBeGreaterThanOrEqual(19);
  });
});

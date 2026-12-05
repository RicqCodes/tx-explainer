import { readdirSync } from 'node:fs';
import { test as base, expect, type Page } from '@playwright/test';

// Every published replay, so new examples are tested without editing this list.
export const REPLAYS: readonly string[] = readdirSync(new URL('../web/replays/', import.meta.url))
  .filter((f) => f.endsWith('.json'))
  .map((f) => f.replace(/\.json$/, ''))
  .sort();

export const EULER_HASH = '0xc310a0affe2169d1f6feec1c63dbc7f7c62a887fa48795d327d4d2da2d6b111d';

// Collects console errors, uncaught exceptions and failed or 4xx/5xx requests.
export const test = base.extend<{ problems: string[] }>({
  problems: async ({ page }, use) => {
    const problems: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => problems.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`));
    page.on('response', (r) => { if (r.status() >= 400) problems.push(`http ${r.status()}: ${r.url()}`); });
    await use(problems);
  },
});

export { expect };

// Waits for hydration, so clicks and key presses are not lost before React attaches handlers.
export async function openReplay(page: Page, name: string, query = '') {
  await page.goto(`/replay/${name}${query}`);
  await expect(page.getByRole('slider', { name: 'Replay position' })).toBeVisible();
  await expect(page.locator('.time')).not.toHaveText(/^0\.0s/, { timeout: 15_000 }).catch(() => {});
}

export async function skipToAnswer(page: Page) {
  await page.getByRole('button', { name: 'Skip to the answer' }).click();
  await expect(page.locator('.verdict')).toBeVisible();
}

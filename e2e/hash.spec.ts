import { test, expect, EULER_HASH } from './fixtures';

const UNRECORDED = `0x${'ab'.repeat(32)}`;

test.describe('hash box', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#hash')).toBeEditable();
  });

  test('upper-case hash with surrounding spaces opens the Euler replay', async ({ page }) => {
    await page.locator('#hash').fill(`   0x${EULER_HASH.slice(2).toUpperCase()}   `);
    await page.getByRole('button', { name: 'Explain' }).click();
    await expect(page).toHaveURL(/\/replay\/exploit$/);
    await expect(page.locator('h1')).toBeVisible();
  });

  test('an Etherscan link opens the replay', async ({ page }) => {
    await page.locator('#hash').fill(`https://etherscan.io/tx/${EULER_HASH}`);
    await page.locator('#hash').press('Enter');
    await expect(page).toHaveURL(/\/replay\/exploit$/);
  });

  test('empty submit asks for a hash', async ({ page }) => {
    await page.getByRole('button', { name: 'Explain' }).click();
    await expect(page.locator('#ask-msg')).toHaveText('Paste a transaction hash first.');
    await expect(page).toHaveURL(/\/$/);
  });

  test('0x1234 is rejected as not a hash', async ({ page }) => {
    await page.locator('#hash').fill('0x1234');
    await page.getByRole('button', { name: 'Explain' }).click();
    await expect(page.locator('#ask-msg')).toContainText('That is not a transaction hash');
    await expect(page).toHaveURL(/\/$/);
  });

  test('an unrecorded 64-hex hash says live runs are off', async ({ page }) => {
    await page.locator('#hash').fill(UNRECORDED);
    await page.getByRole('button', { name: 'Explain' }).click();
    await expect(page.locator('#ask-msg')).toContainText('Live runs are switched off');
    await expect(page).toHaveURL(/\/$/);
  });

  test('a message clears after a successful lookup is attempted following an error', async ({ page }) => {
    await page.getByRole('button', { name: 'Explain' }).click();
    await expect(page.locator('#ask-msg')).toHaveClass(/is-shown/);
    await page.locator('#hash').fill(EULER_HASH);
    await page.getByRole('button', { name: 'Explain' }).click();
    await expect(page).toHaveURL(/\/replay\/exploit$/);
  });
});

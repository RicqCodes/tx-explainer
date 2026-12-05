import { test, expect, openReplay } from './fixtures';

const slider = (page: import('@playwright/test').Page) => page.getByRole('slider', { name: 'Replay position' });
const valueNow = async (page: import('@playwright/test').Page) => Number(await slider(page).getAttribute('aria-valuenow'));

test.describe('player on /replay/exploit', () => {
  test.beforeEach(async ({ page }) => { await openReplay(page, 'exploit'); });

  test('play/pause toggles the button label', async ({ page }) => {
    const play = page.locator('button.play');
    await expect(play).toHaveAttribute('aria-label', 'Pause'); // autoplay
    await play.click();
    await expect(play).toHaveAttribute('aria-label', 'Play');
    await play.click();
    await expect(play).toHaveAttribute('aria-label', 'Pause');
  });

  test('1x and 4x toggle aria-pressed', async ({ page }) => {
    const one = page.getByRole('button', { name: '1×' });
    const four = page.getByRole('button', { name: '4×' });
    await expect(one).toHaveAttribute('aria-pressed', 'true');
    await expect(four).toHaveAttribute('aria-pressed', 'false');
    await four.click();
    await expect(four).toHaveAttribute('aria-pressed', 'true');
    await expect(one).toHaveAttribute('aria-pressed', 'false');
    await one.click();
    await expect(one).toHaveAttribute('aria-pressed', 'true');
  });

  test('End reaches the answer, Home returns to the start', async ({ page }) => {
    await slider(page).focus();
    await page.keyboard.press('End');
    await expect(page.locator('.verdict')).toBeVisible();
    await expect(page.locator('button.play')).toHaveAttribute('aria-label', 'Replay from the start');
    await page.keyboard.press('Home');
    await expect(page.locator('.verdict')).toHaveCount(0);
    await expect(slider(page)).toHaveAttribute('aria-valuenow', '0');
  });

  test('aria-valuenow grows while playing', async ({ page }) => {
    await page.getByRole('button', { name: '4×' }).click();
    const first = await valueNow(page);
    await expect.poll(() => valueNow(page), { timeout: 10_000 }).toBeGreaterThan(first);
  });

  test('clicking 70% along the track seeks there and pauses', async ({ page }) => {
    const track = slider(page);
    const box = (await track.boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.7, box.y + box.height / 2);
    await expect(page.locator('button.play')).toHaveAttribute('aria-label', 'Play');
    const max = Number(await track.getAttribute('aria-valuemax'));
    const now = await valueNow(page);
    expect(now).toBeGreaterThan(0);
    expect(now).toBeLessThan(max);
    // Pointer position is mapped onto uneven segments, so only require the right region of the track.
    const head = await page.locator('.track .head').evaluate((el) => parseFloat((el as HTMLElement).style.left));
    expect(head).toBeGreaterThan(65);
    expect(head).toBeLessThan(75);
    // Stays put once paused.
    const settled = await valueNow(page);
    await expect.poll(() => valueNow(page)).toBe(settled);
  });

  test('meter shows a dollar figure once balances are read', async ({ page }) => {
    const value = page.locator('.meter-value');
    await page.getByRole('button', { name: '4×' }).click();
    // Seek to the end of the run minus nothing: the answer state always has balances read.
    await slider(page).focus();
    await page.keyboard.press('End');
    await expect(value).toContainText('$');
    await page.keyboard.press('Home');
    await expect(value).toHaveText('—');
  });

  test('meter turns from a dash to a dollar figure during normal playback at 4x', async ({ page }) => {
    const value = page.locator('.meter-value');
    await expect(value).toHaveText('—');
    await page.getByRole('button', { name: '4×' }).click();
    await expect(value).toContainText('$', { timeout: 30_000 });
    await expect(page.locator('.meter-label')).not.toHaveText('Reading the balances…');
  });

  test('space toggles play when the body has focus', async ({ page }) => {
    const play = page.locator('button.play');
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await expect(play).toHaveAttribute('aria-label', 'Pause');
    await page.keyboard.press('Space');
    await expect(play).toHaveAttribute('aria-label', 'Play');
    await page.keyboard.press('Space');
    await expect(play).toHaveAttribute('aria-label', 'Pause');
  });

  test('arrow keys move through the run when the body has focus', async ({ page }) => {
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('button.play')).toHaveAttribute('aria-label', 'Play');
    const after = await valueNow(page);
    expect(after).toBeGreaterThan(0);
    await page.keyboard.press('ArrowLeft');
    await expect.poll(() => valueNow(page)).toBeLessThan(after);
  });

  test('space on a focused button does not also toggle play', async ({ page }) => {
    const four = page.getByRole('button', { name: '4×' });
    await four.focus();
    await page.keyboard.press('Space');
    await expect(four).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('button.play')).toHaveAttribute('aria-label', 'Pause');
  });

  test('replay button restarts after the run finishes', async ({ page }) => {
    await page.getByRole('button', { name: 'Skip to the answer' }).click();
    await expect(page.locator('.verdict')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Skip to the answer' })).toBeDisabled();
    await page.locator('button.play').click();
    await expect(page.locator('.verdict')).toHaveCount(0);
  });

  test('copy button reads Copied', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.getByRole('button', { name: 'Copy', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
    const text = await page.evaluate(() => navigator.clipboard.readText());
    expect(text).toBe('0xc310a0affe2169d1f6feec1c63dbc7f7c62a887fa48795d327d4d2da2d6b111d');
    await expect(page.getByRole('button', { name: 'Copy', exact: true })).toBeVisible(); // reverts
  });
});

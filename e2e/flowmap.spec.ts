import { test, expect, openReplay, skipToAnswer } from './fixtures';

test.describe('money map on /replay/exploit', () => {
  test.beforeEach(async ({ page }) => {
    await openReplay(page, 'exploit');
    await skipToAnswer(page);
    await page.locator('.flowmap').scrollIntoViewIfNeeded();
  });

  test('dragging a node moves it', async ({ page }) => {
    const node = page.locator('.fnode').first();
    const before = await node.getAttribute('transform');
    const box = (await node.boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 40, y + 40, { steps: 5 });
    await page.mouse.move(x + 80, y + 20, { steps: 5 });
    await page.mouse.up();
    await expect(node).not.toHaveAttribute('transform', before!);
    const after = await node.getAttribute('transform');
    expect(after).not.toBe(before);
    await expect(node).not.toHaveClass(/is-dragging/);
  });

  test('hovering a node dims unrelated links', async ({ page }) => {
    const svg = page.locator('.flowmap svg');
    await expect(svg).not.toHaveClass(/has-hover/);
    await page.locator('.fnode').first().hover();
    await expect(svg).toHaveClass(/has-hover/);
    await page.mouse.move(0, 0);
    await expect(svg).not.toHaveClass(/has-hover/);
  });

  test('the map has an accessible label', async ({ page }) => {
    await expect(page.locator('.flowmap svg')).toHaveAttribute('role', 'img');
    await expect(page.locator('.flowmap svg')).toHaveAttribute('aria-label', /Where the money went/);
  });
});

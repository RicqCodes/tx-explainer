import { test, expect, REPLAYS, skipToAnswer } from './fixtures';
import type { Page } from '@playwright/test';

async function unlabelled(page: Page) {
  return page.evaluate(() => {
    const bad: string[] = [];
    document.querySelectorAll('img').forEach((i) => { if (!i.hasAttribute('alt')) bad.push(`img ${i.src}`); });
    document.querySelectorAll('svg').forEach((s) => {
      const hidden = s.closest('[aria-hidden="true"]') !== null;
      const labelled = s.getAttribute('aria-label') || s.getAttribute('aria-labelledby') || s.querySelector('title');
      if (!hidden && !labelled) bad.push(`svg ${s.getAttribute('class') ?? ''}`);
      if (s.getAttribute('role') === 'img' && !labelled) bad.push(`svg role=img without label`);
    });
    document.querySelectorAll('[role="img"]').forEach((e) => { if (!e.getAttribute('aria-label')) bad.push('role=img without label'); });
    return bad;
  });
}

test.describe('accessibility', () => {
  test('home has exactly one h1 and no unlabelled graphics', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toHaveCount(1);
    expect(await unlabelled(page)).toEqual([]);
  });

  for (const name of REPLAYS) {
    test(`${name}: one h1 and labelled graphics, before and after the answer`, async ({ page }) => {
      await page.goto(`/replay/${name}`);
      await expect(page.locator('h1')).toHaveCount(1);
      expect(await unlabelled(page)).toEqual([]);
      await skipToAnswer(page);
      await expect(page.locator('h1')).toHaveCount(1);
      expect(await unlabelled(page)).toEqual([]);
    });
  }

  test('home controls are reachable by Tab and show a focus outline', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#hash')).toBeEditable();
    const seen = new Set<string>();
    const outlines: string[] = [];
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab');
      const info = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        const cs = getComputedStyle(el);
        const wrap = el.closest('.ask');
        const wcs = wrap ? getComputedStyle(wrap) : null;
        return {
          isBody: el === document.body,
          id: el.id || el.getAttribute('href') || el.textContent?.trim().slice(0, 20) || el.tagName,
          outline: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0,
          // The hash input draws its focus ring on the wrapping form instead.
          wrapRing: !!wcs && wcs.boxShadow !== 'none',
        };
      });
      if (info.isBody) continue; // Tab wrapped around to the document
      seen.add(info.id);
      if (!info.outline && !info.wrapRing) outlines.push(info.id);
    }
    for (const want of ['hash', '/#examples', '/#how', '/replay/exploit']) expect(seen, want).toContain(want);
    expect(seen.has('Explain')).toBe(true);
    expect(outlines).toEqual([]);
  });

  test('replay controls are reachable by Tab with a visible outline', async ({ page }) => {
    await page.goto('/replay/exploit');
    await expect(page.getByRole('slider')).toBeVisible();
    const wanted = ['Replay position', 'Pause', '1×', '4×', 'Skip to the answer', 'Copy'];
    const reached = new Set<string>();
    const noOutline: string[] = [];
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press('Tab');
      const info = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        const cs = getComputedStyle(el);
        return {
          isBody: el === document.body,
          name: el.getAttribute('aria-label') ?? el.textContent?.trim() ?? el.tagName,
          visible: el.matches(':focus-visible') && cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0,
        };
      });
      if (info.isBody) continue; // Tab wrapped around to the document
      reached.add(info.name);
      if (!info.visible) noOutline.push(info.name);
    }
    for (const w of wanted) expect(reached, w).toContain(w);
    expect(noOutline).toEqual([]);
  });
});

import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 } });

test('mobile landing: CTA is a large touch target and the page does not overflow', async ({ page }) => {
  await page.goto('/');
  const cta = page.getByRole('link', { name: 'Launch Live App' }).first();
  await expect(cta).toBeVisible();
  const box = await cta.boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(48);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test('mobile menu opens, navigates and closes', async ({ page }) => {
  await page.goto('/app?demo=1');
  await expect(page).toHaveURL(/\/app\/dashboard/, { timeout: 15_000 });
  await page.getByRole('button', { name: 'Open menu' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('link', { name: 'Journal' }).click();
  await expect(page).toHaveURL(/\/app\/journal/);
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.locator('main')).not.toContainText('NaN');
});

for (const path of ['/app/dashboard', '/app/scenario', '/app/replay', '/app/import', '/app/behaviour', '/app/reports']) {
  test(`no horizontal page overflow on ${path}`, async ({ page }) => {
    await page.goto('/app?demo=1');
    await expect(page).toHaveURL(/\/app\/dashboard/, { timeout: 15_000 });
    await page.goto(path);
    await page.waitForTimeout(500);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}

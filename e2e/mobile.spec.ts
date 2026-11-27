import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 } });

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

test('mobile dashboard has no horizontal page overflow', async ({ page }) => {
  await page.goto('/app?demo=1');
  await expect(page).toHaveURL(/\/app\/dashboard/, { timeout: 15_000 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
});

import { expect, test, type Page } from '@playwright/test';

const routes = [
  ['/app/risk-check', 'Would this trade survive your own rules?'],
  ['/app/behaviour', 'Where the rules break — and what it costs'],
  ['/app/assistant', 'Ask your own journal a hard question.'],
  ['/app/journal', 'Every trade, including the ugly ones.'],
  ['/app/scenario', 'Stress-test the edge, not the story.'],
  ['/app/review', 'One week. One lesson. One change.'],
  ['/app/methodology', 'Every number has a definition.'],
  ['/app/settings', 'Settings, guardrails and privacy.'],
  ['/app/import', 'A CSV, not your broker password.'],
] as const;

async function collectErrors(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

async function openDemo(page: Page) {
  await page.goto('/app?demo=1');
  await expect(page).toHaveURL(/\/app\/dashboard/, { timeout: 15_000 });
  await expect(page.getByText('SYNTHETIC DEMO').first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

test.describe('landing and demo', () => {
  test('loads the landing page and opens the demo journal', async ({ page }) => {
    const errors = await collectErrors(page);
    await page.goto('/');
    await expect(page).toHaveTitle(/Viraam/);
    await expect(
      page.getByRole('heading', { name: /Your strategy isn’t the problem/i }),
    ).toBeVisible();
    await expect(page.getByText(/DECISION SUPPORT, NOT STOCK TIPS/i).first()).toBeVisible();

    await page.getByRole('link', { name: /Open the 90-day demo/i }).first().click();
    await expect(page).toHaveURL(/\/app\/dashboard/, { timeout: 15_000 });
    await expect(page.getByText('SYNTHETIC DEMO').first()).toBeVisible();
    await expect(page.locator('body')).not.toContainText('NaN');
    expect(errors).toEqual([]);
  });

  test('renders every signed-in route without a runtime error', async ({ page }) => {
    const errors = await collectErrors(page);
    await openDemo(page);
    for (const [path, heading] of routes) {
      await page.goto(path);
      await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
      await expect(page.locator('main')).not.toContainText('NaN');
    }
    expect(errors).toEqual([]);
  });
});

test.describe('core interactions', () => {
  test('risk checker keeps the no-order boundary and shows a verdict', async ({ page }) => {
    await openDemo(page);
    await page.goto('/app/risk-check');
    await expect(page.getByText('NO ORDER PLACED')).toBeVisible();
    await expect(page.getByText(/Rule checklist/i)).toBeVisible();
    await expect(page.getByText(/5\/7 pass|6\/7 pass|7\/7 pass|4\/7 pass/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Copy plan/i })).toBeEnabled();
  });

  test('journal search narrows the visible records', async ({ page }) => {
    await openDemo(page);
    await page.goto('/app/journal');
    const search = page.getByPlaceholder(/Search instrument, note, setup/i);
    await search.fill('BANKNIFTY');
    await expect(page.locator('tbody tr').first()).toContainText('BANKNIFTY');
    const symbols = await page.locator('tbody tr td:nth-child(2)').allInnerTexts();
    expect(symbols.length).toBeGreaterThan(0);
    expect(symbols.every((text) => text.includes('BANKNIFTY'))).toBe(true);
  });

  test('weekly review saves and survives a reload', async ({ page }) => {
    await openDemo(page);
    await page.goto('/app/review');

    for (const label of [
      'Read every trade in the week, including the winners.',
      'Checked which rule breaches cost money — and which did not.',
      'Separated bad process from bad outcome.',
      'Chose one rule to test for the next four weeks.',
    ]) {
      await page.getByRole('button', { name: label }).click();
    }

    const focus = 'No change — protect the sample for four weeks';
    await page.locator('select').nth(1).selectOption({ label: focus });
    await page.getByRole('button', { name: /Save review/i }).click();
    await expect(page.getByText(/Saved\. The next review starts with this focus/i)).toBeVisible();

    await page.reload();
    await expect(page.getByRole('heading', { name: 'Your saved reviews' })).toBeVisible();
    await expect(page.locator('tbody')).toContainText(focus);
  });

  test('scenario lab can inherit the journal and explains its limits', async ({ page }) => {
    await openDemo(page);
    await page.goto('/app/scenario');
    await page.getByRole('button', { name: /Use my journal/i }).click();
    await expect(page.getByText(/Inputs were populated from your journal/i)).toBeVisible();
    await expect(page.getByText(/What this model cannot do/i)).toBeVisible();
    await expect(page.getByText(/Chance of profit/i)).toBeVisible();
    await expect(page.getByText(/Does not forecast|no return prediction/i).first()).toBeVisible();
  });
});


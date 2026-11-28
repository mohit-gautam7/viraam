import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const routes = [
  ['/app/dashboard', /Green P&L|Red P&L|leaky|tight|process/i],
  ['/app/import', 'A CSV, not your broker password.'],
  ['/app/risk-check', 'Would this trade survive your own rules?'],
  ['/app/behaviour', 'Where the rules break — and what it costs'],
  ['/app/replay', 'Step through the session as it happened.'],
  ['/app/reports', 'Every cut of your performance, after charges.'],
  ['/app/assistant', 'Ask your own journal a hard question.'],
  ['/app/journal', 'Every trade, including the ugly ones.'],
  ['/app/scenario', 'Replay your own trades under better rules.'],
  ['/app/review', 'One week. One lesson. One change.'],
  ['/app/methodology', 'Every number has a definition.'],
  ['/app/settings', 'Settings, guardrails and privacy.'],
] as const;

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    // WebGL may be unavailable in headless runs; the 3D views fall back to 2D by design.
    if (message.type() === 'error' && !/WebGL|THREE/i.test(message.text())) errors.push(message.text());
  });
  return errors;
}

async function openDemo(page: Page) {
  await page.goto('/app?demo=1');
  await expect(page).toHaveURL(/\/app\/dashboard/, { timeout: 15_000 });
  await expect(page.getByText('Synthetic demo', { exact: false }).first()).toBeVisible({ timeout: 15_000 });
}

test.describe('landing', () => {
  test('hero, dominant CTA and live demo calculation', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('/');
    await expect(page).toHaveTitle(/VIRAAM|Viraam/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Your biggest trading risk might be');
    const cta = page.getByRole('link', { name: 'Launch Live App' }).first();
    await expect(cta).toBeVisible();
    const box = await cta.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(56);

    // The interactive preview recalculates from the demo journal.
    await page.getByRole('link', { name: /Explore interactive demo/i }).click();
    const withRules = page.getByText('Net with rules').locator('..');
    const before = await withRules.innerText();
    await page.getByRole('checkbox').first().uncheck();
    await expect(withRules).not.toHaveText(before);

    await cta.click();
    await expect(page).toHaveURL(/\/app\/dashboard/, { timeout: 15_000 });
    await expect(page.locator('body')).not.toContainText('NaN');
    expect(errors).toEqual([]);
  });

  test('landing has no serious or critical axe violations', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(800);
    const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).exclude('canvas').analyze();
    const serious = result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious.map((v) => `${v.id}: ${v.nodes.length} ${v.nodes[0]?.target.join(' ')}`)).toEqual([]);
  });
});

test.describe('app routes', () => {
  test('every route renders without runtime errors or NaN', async ({ page }) => {
    const errors = collectErrors(page);
    await openDemo(page);
    for (const [path, heading] of routes) {
      await page.goto(path);
      await expect(page.getByRole('heading', { name: heading }).first()).toBeVisible();
      await expect(page.locator('main')).not.toContainText('NaN');
    }
    expect(errors).toEqual([]);
  });

  test('key app pages have no serious or critical axe violations', async ({ page }) => {
    await openDemo(page);
    const found: string[] = [];
    for (const path of ['/app/dashboard', '/app/scenario', '/app/import', '/app/behaviour', '/app/replay']) {
      await page.goto(path);
      await page.waitForTimeout(600);
      const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).exclude('canvas').analyze();
      result.violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .forEach((v) => found.push(`${path} ${v.id}: ${v.nodes.length} ${v.nodes[0]?.target.join(' ')}`));
    }
    expect(found).toEqual([]);
  });
});

test.describe('core journeys', () => {
  test('import: sample tradebook reconciles, imports and undoes', async ({ page }) => {
    await openDemo(page);
    await page.goto('/app/import');
    await page.getByRole('button', { name: 'Try the sample now' }).click();
    await expect(page.getByText('4 valid trades', { exact: false })).toBeVisible();
    await expect(page.getByText(/open long position of 40/)).toBeVisible();
    await expect(page.getByText('balanced', { exact: true })).toBeVisible();
    await expect(page.getByText('₹6,809.00 vs ₹6,809.00')).toBeVisible();
    await page.getByRole('button', { name: /Add to journal/ }).click();
    await expect(page.getByText(/4 trades imported/)).toBeVisible();
    await page.getByRole('button', { name: /Undo import of sample/ }).click();
    await expect(page.getByRole('button', { name: /Undo import of sample/ })).toHaveCount(0);
  });

  test('scenario lab: controls drive the what-if and tabs deep-link', async ({ page }) => {
    await openDemo(page);
    await page.goto('/app/scenario');
    const skipped = page.getByText('Skipped trades', { exact: true }).locator('..');
    const before = await skipped.innerText();
    await page.getByRole('group', { name: 'Scenario presets' }).getByRole('button', { name: 'As traded' }).click();
    await expect(skipped).not.toHaveText(before);
    await page.getByRole('button', { name: 'Monte Carlo' }).click();
    await expect(page).toHaveURL(/tab=bootstrap/);
    await expect(page.getByText('Median final equity')).toBeVisible();
    await page.goto('/app/scenario?tab=surface');
    await expect(page.getByText('Same data as a table')).toBeVisible();
  });

  test('replay: stepping moves the clock and shows evidence', async ({ page }) => {
    await openDemo(page);
    await page.goto('/app/replay');
    const clock = page.getByText(/^\d\d:\d\d IST$/).first();
    const t0 = await clock.innerText();
    await page.getByRole('button', { name: 'Step to previous event' }).click();
    await expect(clock).not.toHaveText(t0);
    await expect(page.getByRole('heading', { name: 'Why was it flagged?' })).toBeVisible();
  });

  test('assistant answers with cited trades that open in replay', async ({ page }) => {
    await openDemo(page);
    await page.goto('/app/assistant');
    await page.getByPlaceholder(/Ask why the month is red/).fill('Which trades had the highest charges?');
    await page.getByRole('button', { name: 'Send question' }).click();
    const cite = page.locator('a[href*="/app/replay?trade="]').first();
    await expect(cite).toBeVisible();
    await cite.click();
    await expect(page).toHaveURL(/\/app\/replay\?trade=/);
  });

  test('command palette navigates and theme toggles', async ({ page }) => {
    await openDemo(page);
    await page.keyboard.press('Control+k');
    await page.getByRole('combobox').fill('scenario');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/app\/scenario/);
    await page.getByRole('button', { name: 'Switch to light theme' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'paper');
  });

  test('risk checker shows a verdict and charges, never an order', async ({ page }) => {
    await openDemo(page);
    await page.goto('/app/risk-check');
    await expect(page.getByText('No order placed', { exact: false }).first()).toBeVisible();
    await expect(page.getByText(/Charges if stopped/)).toBeVisible();
    await expect(page.getByRole('button', { name: /Copy plan/i })).toBeEnabled();
  });

  test('journal search narrows the visible records', async ({ page }) => {
    await openDemo(page);
    await page.goto('/app/journal');
    await page.getByPlaceholder(/Search instrument, note, setup/i).fill('BANKNIFTY');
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
    await expect(page.locator('tbody')).toContainText(focus);
  });

  test('reports: filters drive KPIs, calendar links to replay, breakdown switches', async ({ page }) => {
    await openDemo(page);
    await page.goto('/app/reports');
    await expect(page.getByText('144 of 144 trades in view')).toBeVisible();
    await page.getByLabel('Direction').selectOption('Short');
    await expect(page.getByText(/^\d+ of 144 trades in view/)).not.toHaveText('144 of 144 trades in view');
    await page.getByRole('button', { name: 'Weekday' }).click();
    await expect(page.getByRole('rowheader', { name: 'Mon' })).toBeVisible();
    await page.locator('a[href*="/app/replay?day="]').first().click();
    await expect(page).toHaveURL(/\/app\/replay\?day=/);
  });

  test('pause: start from the risk checker, banner counts down, end early is recorded', async ({ page }) => {
    await openDemo(page);
    await page.goto('/app/risk-check');
    await page.getByRole('button', { name: 'Pause 10 min' }).click();
    await page.getByRole('button', { name: 'Start 10-minute pause' }).click();
    await expect(page.getByText('Breathe. The market will still be there.')).toBeVisible();
    await page.getByRole('button', { name: 'Minimise' }).click();
    await expect(page.getByText(/Pause running/)).toBeVisible();
    await page.getByRole('status').getByRole('button', { name: 'End early' }).click();
    await expect(page.getByText(/Pause running/)).toHaveCount(0);
    const log = await page.evaluate(() => JSON.parse(localStorage.getItem('viraam-store-v1') ?? '{}').state.pauseLog);
    expect(log[0].endedEarly).toBe(true);
  });

  test('installable: web app manifest and icons are served', async ({ page, request }) => {
    await page.goto('/');
    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    const res = await request.get(href!);
    expect(res.ok()).toBe(true);
    const manifest = await res.json();
    expect(manifest.display).toBe('standalone');
    expect(manifest.icons.some((i: { sizes: string }) => i.sizes === '512x512')).toBe(true);
    expect((await request.get('/icon-512.png')).ok()).toBe(true);
    expect((await request.get('/sw.js')).ok()).toBe(true);
  });

  test('deep link to a nested route works on a fresh load', async ({ page }) => {
    await openDemo(page);
    await page.goto('/app/scenario?tab=bootstrap');
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Replay your own trades under better rules.' })).toBeVisible();
  });
});

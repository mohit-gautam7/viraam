import { chromium } from 'playwright';
import fs from 'node:fs';

const base = 'http://127.0.0.1:5173';
const out = 'screenshots/tmp';
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await context.newPage();
const errors = [];
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
});
page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

await page.goto(`${base}/`, { waitUntil: 'networkidle' });
await page.screenshot({ path: `${out}/landing.png`, fullPage: false });
console.log('landing title:', await page.title());
console.log('landing h1:', await page.locator('h1').first().innerText().catch(() => 'missing'));

await page.getByRole('link', { name: /Open the 90-day demo/i }).first().click();
await page.waitForURL('**/app/dashboard', { timeout: 10000 });
await page.waitForTimeout(1200);
await page.screenshot({ path: `${out}/dashboard-1440.png`, fullPage: false });
console.log('dashboard h2:', await page.locator('main h2').first().innerText().catch(() => 'missing'));
console.log('body has NaN:', (await page.locator('body').innerText()).includes('NaN'));

const routes = [
  ['risk-check', 'risk'],
  ['behaviour', 'behaviour'],
  ['assistant', 'assistant'],
  ['journal', 'journal'],
  ['scenario', 'scenario'],
  ['review', 'review'],
  ['methodology', 'methodology'],
  ['settings', 'settings'],
  ['import', 'import'],
];
for (const [route, name] of routes) {
  await page.goto(`${base}/app/${route}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  const text = await page.locator('main').innerText().catch(() => '');
  if (text.includes('NaN')) console.log(`NaN found on ${route}`);
  const h = await page.locator('main h2').first().innerText().catch(() => '');
  console.log(`${route}: ${h.replace(/\n/g, ' ')}`);
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: false });
}

console.log('errors:', errors.length ? errors : 'none');
await browser.close();

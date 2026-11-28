import { chromium } from "@playwright/test";

const BASE = process.env.BASE_URL || "http://127.0.0.1:4173";
const OUT = "screenshots";

const shots = [
  { name: "landing-1440", path: "/", viewport: { width: 1440, height: 900 } },
  { name: "landing-390", path: "/", viewport: { width: 390, height: 844 } },
  { name: "dashboard-1440", path: "/app?demo=1", viewport: { width: 1440, height: 900 }, wait: /dashboard/ },
  { name: "dashboard-1920", path: "/app?demo=1", viewport: { width: 1920, height: 1080 }, wait: /dashboard/ },
  { name: "dashboard-834", path: "/app?demo=1", viewport: { width: 834, height: 1112 }, wait: /dashboard/ },
  { name: "dashboard-390", path: "/app?demo=1", viewport: { width: 390, height: 844 }, wait: /dashboard/ },
  { name: "dashboard-360", path: "/app?demo=1", viewport: { width: 360, height: 800 }, wait: /dashboard/ },
  { name: "risk-1440", path: "/app/risk-check", viewport: { width: 1440, height: 900 }, demo: true },
  { name: "behaviour-1440", path: "/app/behaviour", viewport: { width: 1440, height: 900 }, demo: true },
  { name: "assistant-1440", path: "/app/assistant", viewport: { width: 1440, height: 900 }, demo: true },
  { name: "journal-1440", path: "/app/journal", viewport: { width: 1440, height: 900 }, demo: true },
  { name: "scenario-1440", path: "/app/scenario", viewport: { width: 1440, height: 900 }, demo: true },
  { name: "review-1440", path: "/app/review", viewport: { width: 1440, height: 900 }, demo: true },
  { name: "methodology-1440", path: "/app/methodology", viewport: { width: 1440, height: 900 }, demo: true },
  { name: "settings-1440", path: "/app/settings", viewport: { width: 1440, height: 900 }, demo: true },
  { name: "import-1440", path: "/app/import", viewport: { width: 1440, height: 900 }, demo: true },
  { name: "import-reconcile-1440", path: "/app/import", viewport: { width: 1440, height: 1400 }, demo: true, click: "Try the sample now" },
  { name: "replay-1440", path: "/app/replay", viewport: { width: 1440, height: 900 }, demo: true },
  { name: "scenario-bootstrap-1440", path: "/app/scenario?tab=bootstrap", viewport: { width: 1440, height: 900 }, demo: true },
  { name: "scenario-surface-1440", path: "/app/scenario?tab=surface", viewport: { width: 1440, height: 900 }, demo: true, settle: 4000 },
  { name: "scenario-390", path: "/app/scenario", viewport: { width: 390, height: 844 }, demo: true },
  { name: "landing-demo-1440", path: "/#demo", viewport: { width: 1440, height: 900 } },
  { name: "pause-1440", path: "/app/risk-check", viewport: { width: 1440, height: 900 }, demo: true, clicks: ["Pause 10 min", "Start 10-minute pause"] },
  { name: "reports-1440", path: "/app/reports", viewport: { width: 1440, height: 1100 }, demo: true },
  { name: "reports-390", path: "/app/reports", viewport: { width: 390, height: 844 }, demo: true },
];

const browser = await chromium.launch({ channel: "chrome", headless: true });
for (const s of shots) {
  const ctx = await browser.newContext({ viewport: s.viewport, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  if (s.demo) {
    await page.goto(`${BASE}/app?demo=1`);
    await page.waitForURL(/dashboard/, { timeout: 15000 });
  }
  await page.goto(`${BASE}${s.path}`);
  if (s.wait) await page.waitForURL(s.wait, { timeout: 15000 });
  if (s.click) await page.getByRole("button", { name: s.click }).click();
  for (const c of s.clicks ?? []) await page.getByRole("button", { name: c }).click();
  await page.waitForTimeout(s.settle ?? 2200);
  await page.screenshot({ path: `${OUT}/${s.name}.png`, fullPage: false });
  console.log("saved", s.name);
  await ctx.close();
}
await browser.close();
console.log("done");

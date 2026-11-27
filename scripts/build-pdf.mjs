import { chromium } from "@playwright/test";
import { resolve } from "node:path";

const htmlPath = resolve("submission/viraam-two-page.html");
const outPath = resolve("submission/viraam-two-page.pdf");

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage();
await page.goto(`file:///${htmlPath.replace(/\\/g, "/")}`, { waitUntil: "networkidle" });
await page.pdf({
  path: outPath,
  format: "A4",
  printBackground: true,
  margin: { top: "12mm", right: "12mm", bottom: "12mm", left: "12mm" },
});
await browser.close();
console.log("wrote", outPath);

import { chromium } from "@playwright/test";
import { resolve } from "node:path";

const htmlPath = resolve("submission/viraam-deck.html");
const outPath = resolve("submission/viraam-deck.pdf");

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage();
await page.goto(`file:///${htmlPath.replace(/\\/g, "/")}`, { waitUntil: "networkidle" });
await page.pdf({
  path: outPath,
  format: "A4",
  printBackground: true,
  margin: { top: "0", right: "0", bottom: "0", left: "0" }, preferCSSPageSize: true,
});
await browser.close();
console.log("wrote", outPath);

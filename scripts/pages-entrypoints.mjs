// GitHub Pages has no SPA rewrites. Copy index.html to every known route so direct loads and
// refreshes return HTTP 200 (not the 404.html fallback), and keep 404.html for unknown paths.
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const routes = ['app', 'app/dashboard', 'app/import', 'app/risk-check', 'app/behaviour', 'app/replay', 'app/reports', 'app/assistant', 'app/journal', 'app/scenario', 'app/review', 'app/methodology', 'app/market', 'app/settings'];
const index = join(dist, 'index.html');
copyFileSync(index, join(dist, '404.html'));
for (const r of routes) {
  mkdirSync(join(dist, r), { recursive: true });
  copyFileSync(index, join(dist, r, 'index.html'));
}
console.log(`pages: 404.html + ${routes.length} route entrypoints`);

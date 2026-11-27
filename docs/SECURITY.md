# Security report

## 1. Scope

Client-side only. No backend, no authentication, no database, no secrets. Data lives in `localStorage` under key `viraam-v1`.

## 2. Threat model

| Threat | Likelihood | Impact | Mitigation |
|--------|-----------|--------|------------|
| XSS via imported CSV (symbol/notes fields rendered as HTML) | Low | High | React escapes all text; no `dangerouslySetInnerHTML`; no `eval`. CSV fields are treated as strings. |
| Prototype pollution from parsed JSON | Low | Medium | Zod validation on import; no `Object.assign` of untrusted objects into state. |
| Supply-chain compromise (npm) | Low | High | Lockfile committed; `npm audit` run; no postinstall scripts in dependencies reviewed. |
| Data exfiltration via third-party script | Low | High | No third-party scripts, no analytics, no trackers; CSP recommended (not yet set). |
| Shared-device data exposure | Medium | Medium | Clear-data button; export before clear; no passwords stored. |
| Denial of service (huge CSV) | Low | Low | PapaParse with row cap; bad rows reported; UI remains responsive up to ~50k rows. |
| Clickjacking | Low | Low | No sensitive actions; no forms submit to external endpoints. |

## 3. Checks performed

- `npm audit`: run at install; no critical vulnerabilities reported in the lockfile (re-run before release).
- `npm run lint`: ESLint with react-hooks and react-refresh rules.
- No secrets, API keys or tokens in the repository (grep for `sk_`, `api_key`, `password`).
- No `eval`, `Function`, or `dangerouslySetInnerHTML` in `src/`.
- All external links use `rel="noopener noreferrer"`.

## 4. Recommendations before production

1. Add a Content Security Policy header (when hosted): `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'`.
2. Add `X-Frame-Options: DENY` and `Referrer-Policy: no-referrer`.
3. Serve over HTTPS only (HSTS).
4. Add Subresource Integrity for any CDN asset (none currently).
5. Run `npm audit --audit-level=moderate` in CI.
6. Add an axe-core scan to the E2E suite (not yet wired).
7. Document the "clear data" flow in onboarding so users on shared devices know.

## 5. What this product will never do

- Never hold funds, place orders or touch broker APIs beyond read-only CSV import.
- Never send user data off the device.
- Never claim guaranteed returns or "edge".
- Never store credentials.

## v2 additions — 28 Nov 2026

- CSV export uses `Papa.unparse(..., { escapeFormulae: true })`: cells starting with `= + - @` are prefixed to prevent spreadsheet formula injection.
- Import limits: 8 MB per file, 50,000 rows; OHLC upload 1 MB. Every row is validated; invalid rows are listed, never silently dropped.
- No `dangerouslySetInnerHTML`; all imported strings render as text.
- Still no network calls for user data, no secrets in the bundle, no broker credentials, no order execution.
- The public repo's `main` branch was scanned for tokens and keys before the first push (none found).

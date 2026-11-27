# Design system — Viraam

## v2 design system (28 Nov 2026)

- **Themes via tokens:** colours are CSS variables (`src/index.css`) consumed by Tailwind (`rgb(var(--token) / alpha)`). `night` (default): navy/charcoal surfaces `#0A1016 → #18232D`, off-white text `#E9EFF3`, emerald accent `#4FE3A6` (`rust-*` tokens now hold the accent scale), gain `#45D49A`, loss `#F2777A`, amber `#F2C26B`. `paper`: the original warm light palette with rust accent.
- **Always-dark surfaces** (sidebar) use fixed `night` / `snow` tokens so they stay dark in both themes.
- **Contrast:** muted text tokens were raised so axe reports 0 serious/critical violations on tested pages.
- **Type:** Manrope (display), Inter (UI), JetBrains Mono for all numbers.
- **Motion:** 150–300 ms transform/opacity transitions; reveal-on-scroll via IntersectionObserver; respects `prefers-reduced-motion` and the in-app reduced-motion setting; no splash screens.
- **3D:** only data-driven surfaces (risk per trade × volatility → median max drawdown), lazy, on-demand rendering, WebGL guard with 2D fallback, never blocking content or CTA.
- **Primary CTA:** "Launch Live App", 56–64 px tall, emerald, arrow micro-motion, visible focus ring, repeated in header and at page end.
- **References studied:** the PDF concept sheets (landing, dashboard, Scenario Lab, replay, 3D surface). Layouts were reimplemented as working components, not pasted images.

## 1. Principles

1. **Verdict first.** Every screen leads with a sentence, not a chart.
2. **Numbers are the UI.** Money, rates and counts are large; prose is small.
3. **Honest about small samples.** Fewer than 3 occurrences → "too small to signal".
4. **No colour-only meaning.** Every status has an icon and a label.
5. **Local-first is visible.** "Stored in this browser" appears wherever data is touched.

## 2. Palette (Tailwind tokens)

- `ink` #1B1A17 — primary text
- `paper` #F7F4EE — background
- `muted` #6B675F — secondary text
- `accent` #1F6F5C — primary action, positive
- `warn` #B85C2C — risk, negative
- `line` #D9D5CC — borders

## 3. Typography

- Display: Manrope (variable) — headings, verdicts.
- Body: Inter (variable) — UI, prose.
- Mono: JetBrains Mono (variable) — numbers, code, CSV.

## 4. Components

- `Card`, `Kpi`, `Stat`, `ScoreRing` (replaced by progress bar in sidebar), `ChartCard`, `Badge`, `Dialog`, `Tabs`, `Select`, `Slider`, `Switch`.
- All built on Radix primitives for accessibility.
- Motion: Framer Motion for page transitions and number count-ups; reduced-motion respected.

## 5. 3D hero (landing)

- React Three Fiber + Drei, lazy-loaded via `React.lazy` + `Suspense`.
- Static SVG/gradient fallback renders immediately and on any failure.
- `prefers-reduced-motion` disables animation and renders the static fallback.
- Mobile: reduced geometry, no post-processing, lower DPR.
- Bundle: three + R3F in a separate chunk (`three`), never in the main bundle.

## 6. Charts

- Recharts for line, bar, area. Charts chunked separately (`charts`).
- All charts have a text fallback (table or summary sentence) for screen readers.
- Colour-blind-safe palette: accent green vs. warn orange, never red/green alone.

## 7. Responsive breakpoints

- 360, 390, 768, 1024, 1440, 1920.
- Mobile: single column, bottom sheet for filters, hamburger menu (Radix Dialog).
- Desktop: fixed sidebar + main.

## 8. Accessibility

- Focus rings on all interactive elements.
- Skip link to main content.
- ARIA labels on icon-only buttons.
- Dialog traps focus and restores on close.
- All form fields have labels.
- Contrast: text on paper ≥ 4.5:1; large text ≥ 3:1.

## 9. Empty and error states

- Empty journal: explain what to do, link to import and demo.
- Import errors: list bad rows with row numbers; keep good rows.
- No data in assistant: refuse to answer, prompt to import.
- Scenario with capital 0: return 0, no NaN.

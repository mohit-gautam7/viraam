# Design system — Viraam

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

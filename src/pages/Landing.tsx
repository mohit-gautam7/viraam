import { lazy, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Check,
  FlaskConical,
  Lock,
  Menu,
  NotebookPen,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { Disclosure } from '../components/ui';
import { Safe3D } from '../components/Safe3D';
import { cn } from '../lib/cn';
import { generateDemoTrades } from '../lib/demo';
import { annotateTrades } from '../lib/rules';
import { DEFAULT_RULES } from '../lib/types';
import { NO_CHANGE, riskSurface, simulateWhatIf } from '../lib/whatIf';
import { compactMoney, money, signedMoney } from '../lib/format';
import { useStore } from '../store/useStore';

const RiskSurface3D = lazy(() => import('../components/RiskSurface3D'));

const NAV_LINKS = [
  { href: '#demo', label: 'Try it' },
  { href: '#how', label: 'How it works' },
  { href: '#product', label: 'Product' },
  { href: '#evidence', label: 'Evidence' },
  { href: '#faq', label: 'FAQ' },
];

const STEPS = [
  { n: '01', t: 'Import', b: 'Zerodha tradebook or any broker CSV with column mapping. FIFO matching, charges and a reconciliation report. Nothing is silently dropped.' },
  { n: '02', t: 'Understand', b: 'Net P&L after STT, exchange fees, stamp duty and GST. A discipline score with every component shown.' },
  { n: '03', t: 'Reflect', b: 'Each flag links to the trades, the baseline, the threshold and the method. Correlations, never diagnoses.' },
  { n: '04', t: 'Simulate', b: 'Replay your own history under a trade cap, loss cap or cooldown. See avoided losers and missed winners.' },
  { n: '05', t: 'Improve', b: 'A pre-trade risk check and a weekly review that ends in one measurable rule for next week.' },
];

const FEATURES = [
  { icon: Upload, title: 'Import that reconciles', body: 'Long and short FIFO, partial fills, scale-ins, reversals, open positions, duplicate and re-import detection, undo.', tag: 'Data' },
  { icon: BarChart3, title: 'Costs you can audit', body: 'Brokerage, STT, NSE transaction charge, SEBI fee, stamp duty and GST from a versioned schedule. Reported vs calculated.', tag: 'Accuracy' },
  { icon: Activity, title: 'Behaviour with evidence', body: 'Post-loss size increases, overtrading, moved stops. Each with trade IDs, sample size and a caveat.', tag: 'Analytics' },
  { icon: Sparkles, title: 'An anomaly model that runs here', body: 'Isolation Forest trained in your browser on pre-trade context, with a chronological split and a model card. No labels invented.', tag: 'ML' },
  { icon: FlaskConical, title: 'Scenario Lab', body: 'Historical what-if, block-bootstrap Monte Carlo, stress tests and a rotatable 3D risk surface built from your R-multiples.', tag: 'Signature' },
  { icon: ShieldCheck, title: 'Risk check before entry', body: 'Entry, stop, quantity and your limits give rupee risk, remaining daily budget, estimated charges and a verdict.', tag: 'Pre-trade' },
];

const COMPARISON: { label: string; global: boolean | string; broker: boolean | string; viraam: boolean }[] = [
  { label: 'Net P&L after Indian statutory charges', global: 'Varies', broker: 'Contract note', viraam: true },
  { label: 'Replays your history under new rules', global: 'Partial', broker: false, viraam: true },
  { label: 'Shows trade-level evidence for every flag', global: 'Partial', broker: false, viraam: true },
  { label: 'Works without a broker login or API key', global: false, broker: true, viraam: true },
  { label: 'Data stays on your device', global: false, broker: false, viraam: true },
];

const RISKS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];
const VOLS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5];
const SEBI_PROFIT = 'https://www.sebi.gov.in/reports-and-statistics/research/aug-2026/study-profitability-of-individual-traders-in-the-equity-derivatives-segment-fy25-fy26-_103835.html';

function Cell({ value }: { value: boolean | string }) {
  if (value === true) return <Check className="mx-auto h-4 w-4 text-rust-500" aria-label="Yes" />;
  if (value === false) return <X className="mx-auto h-4 w-4 text-ink-400" aria-label="No" />;
  return <span className="text-[11px] text-ink-500">{value}</span>;
}

function LaunchCta({ className, label = 'Launch Live App' }: { className?: string; label?: string }) {
  return (
    <Link
      to="/app?demo=1"
      className={cn(
        'group relative inline-flex h-14 items-center justify-center gap-3 overflow-hidden rounded-2xl bg-rust-500 px-7 text-[17px] font-semibold text-on-accent shadow-glow transition duration-200 hover:-translate-y-0.5 hover:bg-rust-400 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rust-300/60 sm:h-16 sm:px-9 sm:text-lg',
        className,
      )}
    >
      <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full" aria-hidden="true" />
      <span className="relative">{label}</span>
      <ArrowUpRight className="relative h-5 w-5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
    </Link>
  );
}

function Sparkline({ a, b }: { a: number[]; b: number[] }) {
  const all = [...a, ...b];
  const min = Math.min(0, ...all);
  const max = Math.max(1, ...all);
  const y = (v: number) => 38 - ((v - min) / (max - min)) * 36;
  const path = (xs: number[]) => xs.map((v, i) => `${i === 0 ? 'M' : 'L'}${((i / Math.max(1, xs.length - 1)) * 100).toFixed(2)},${y(v).toFixed(2)}`).join(' ');
  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-32 w-full" role="img" aria-label="As traded versus rule-filtered cumulative P&L">
      <line x1="0" x2="100" y1={y(0)} y2={y(0)} stroke="rgb(var(--ink-300))" strokeDasharray="1 2" strokeWidth="0.3" />
      <path d={path(a)} fill="none" stroke="rgb(var(--loss))" strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
      <path d={path(b)} fill="none" stroke="rgb(var(--rust-500))" strokeWidth="2.2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Reveal-on-scroll with IntersectionObserver + CSS (no animation library on the landing path). */
function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return setShown(true);
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        setShown(true);
        io.disconnect();
      }
    }, { rootMargin: '-40px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={cn('transition duration-300 ease-out motion-reduce:transition-none', shown ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0', className)}>
      {children}
    </div>
  );
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  if (!s.length) return 0;
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};

export default function Landing() {
  const [open, setOpen] = useState(false);
  const reducedMotion = useStore((s) => s.reducedMotion);
  const demo = useMemo(() => annotateTrades(generateDemoTrades(), DEFAULT_RULES), []);
  const [surface, setSurface] = useState<number[][]>([]);
  useEffect(() => {
    // Computed after first paint so the hero text and CTA render immediately.
    const run = () => setSurface(riskSurface(demo.map((t) => t.r), { risks: RISKS, vols: VOLS, horizon: 200, paths: 60, seed: 7 }));
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(run, { timeout: 1200 });
    else setTimeout(run, 200);
  }, [demo]);

  // Interactive preview: a real calculation over the synthetic demo journal.
  const [cap, setCap] = useState(3);
  const [cooldown, setCooldown] = useState(20);
  const [lossCap, setLossCap] = useState(true);
  const sim = useMemo(
    () => simulateWhatIf(demo, DEFAULT_RULES.capital, { ...NO_CHANGE, maxTradesPerDay: cap, cooldownMin: cooldown > 0 ? cooldown : null, dailyLossCapPct: lossCap ? 2 : null }),
    [demo, cap, cooldown, lossCap],
  );
  const step = Math.max(1, Math.floor(sim.curve.length / 60));
  const sampled = sim.curve.filter((_, i) => i % step === 0 || i === sim.curve.length - 1);

  // Evidence example computed from the demo: entries within 30 min of a losing exit vs the baseline risk.
  const evidence = useMemo(() => {
    const after = new Set<string>();
    demo.forEach((t, i) => {
      const prev = demo.slice(0, i).reverse().find((p) => p.day === t.day);
      if (!prev || prev.net >= 0) return;
      const gap = (new Date(t.date).getTime() - (new Date(prev.date).getTime() + prev.durationMin * 60000)) / 60000;
      if (gap >= 0 && gap <= 30) after.add(t.id);
    });
    const hit = demo.filter((t) => after.has(t.id));
    const base = median(demo.filter((t) => !after.has(t.id)).map((t) => t.plannedRisk));
    const obs = median(hit.map((t) => t.plannedRisk));
    return { n: hit.length, base, obs, lift: base ? (obs / base - 1) * 100 : 0, ids: hit.slice(-4).map((t) => ({ id: t.id, time: t.date.slice(5, 16).replace('T', ' ') })) };
  }, [demo]);

  return (
      <div data-theme="night" className="min-h-screen bg-paper text-ink-900">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-ink-900 focus:px-4 focus:py-2 focus:text-sm focus:text-paper">
          Skip to content
        </a>
        <header className="sticky top-0 z-40 border-b border-paper-line/70 bg-paper/80 backdrop-blur-xl">
          <div className="mx-auto flex h-[68px] w-full max-w-[1320px] items-center justify-between gap-6 px-4 sm:px-8 lg:px-10">
            <Link to="/" aria-label="Viraam home">
              <Logo dark />
            </Link>
            <nav className="hidden items-center gap-7 md:flex" aria-label="Primary">
              {NAV_LINKS.map((l) => (
                <a key={l.href} href={l.href} className="text-[13px] font-medium text-ink-500 transition hover:text-ink-900">
                  {l.label}
                </a>
              ))}
            </nav>
            <div className="flex items-center gap-2">
              <Link to="/app?demo=1" className="btn h-10 bg-rust-500 !px-4 text-[13px] text-on-accent hover:bg-rust-400 focus-visible:ring-4 focus-visible:ring-rust-300/50">
                Open app <ArrowUpRight className="h-4 w-4" />
              </Link>
              <button
                type="button"
                className="grid h-10 w-10 place-items-center rounded-xl border border-paper-line md:hidden"
                onClick={() => setOpen((o) => !o)}
                aria-label={open ? 'Close menu' : 'Open menu'}
                aria-expanded={open}
              >
                {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>
            </div>
          </div>
          {open && (
            <nav className="border-t border-paper-line px-4 py-3 md:hidden" aria-label="Mobile">
              {NAV_LINKS.map((l) => (
                <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="block py-3 text-sm text-ink-700">
                  {l.label}
                </a>
              ))}
            </nav>
          )}
        </header>

        <main id="main">
          {/* HERO */}
          <section className="relative overflow-hidden">
            <div className="hero-grid absolute inset-0 opacity-60" aria-hidden="true" />
            <div className="absolute -left-40 top-10 h-96 w-96 rounded-full bg-rust-500/10 blur-[120px]" aria-hidden="true" />
            <div className="relative mx-auto grid w-full max-w-[1320px] gap-10 px-4 pb-16 pt-12 sm:px-8 sm:pt-16 lg:grid-cols-[1.02fr_1fr] lg:items-center lg:gap-6 lg:px-10 lg:pb-24 lg:pt-20">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-rust-300/40 bg-rust-50/60 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-rust-600">
                  <span className="h-1.5 w-1.5 rounded-full bg-rust-500" /> Trading discipline · India
                </div>
                <h1 className="mt-6 text-balance font-display text-[40px] font-semibold leading-[1.02] tracking-[-0.045em] sm:text-[58px] lg:text-[64px]">
                  Your biggest trading risk might be <span className="text-rust-500">your own decisions.</span>
                </h1>
                <p className="mt-6 max-w-xl text-[16px] leading-7 text-ink-600 sm:text-[17px]">
                  VIRAAM is a local-first workspace for Indian retail traders. Import your tradebook, see the patterns behind your results with the evidence attached, and replay your own history under better rules.
                </p>
                <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <LaunchCta />
                  <a href="#demo" className="inline-flex h-14 items-center justify-center gap-2 rounded-2xl border border-paper-line px-6 text-[15px] font-semibold text-ink-800 transition hover:border-ink-500 hover:bg-paper-soft sm:h-16">
                    <PlayCircle className="h-5 w-5 text-rust-500" /> Explore interactive demo
                  </a>
                </div>
                <ul className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-500">
                  {['Local-first', 'No trade execution', 'Explainable insights', 'No sign-up'].map((x) => (
                    <li key={x} className="flex items-center gap-1.5">
                      <Check className="h-3.5 w-3.5 text-rust-500" /> {x}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="relative">
                <div className="relative h-[340px] overflow-hidden rounded-[28px] border border-paper-line bg-gradient-to-b from-paper-soft to-paper sm:h-[460px]">
                  <Safe3D
                    className="h-full w-full"
                    fallback={<div className="grid h-full place-items-center p-6 text-center text-sm text-ink-500">3D view unavailable on this device. The same surface is available as a table in Scenario Lab.</div>}
                  >
                    {(visible) =>
                      surface.length > 0 && <RiskSurface3D ambient paused={!visible || reducedMotion} risks={RISKS} vols={VOLS} z={surface} current={{ risk: 1, vol: 1 }} />
                    }
                  </Safe3D>
                  <div className="pointer-events-none absolute bottom-4 left-4 right-4 rounded-2xl border border-paper-line bg-paper-card/85 p-4 backdrop-blur-md sm:left-auto sm:w-[290px]">
                    <div className="text-sm font-semibold text-ink-900">Risk landscape</div>
                    <p className="mt-1 text-[11px] leading-4 text-ink-500">
                      Median max drawdown by risk per trade × volatility, bootstrapped from the synthetic demo journal’s R-multiples. Illustrative, not a forecast.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* EVIDENCE BAND */}
          <section className="border-y border-paper-line bg-paper-soft" aria-label="Market evidence">
            <div className="mx-auto grid w-full max-w-[1320px] gap-px px-4 sm:grid-cols-3 sm:px-8 lg:px-10">
              {[
                { value: '87.7%', label: 'of individual equity-derivative traders lost money in FY26, after costs' },
                { value: '₹91,685 cr', label: 'aggregate net loss of individual traders in FY26' },
                { value: '4.4 lakh', label: 'traders moved from profit to loss once transaction costs were counted' },
              ].map((s) => (
                <Reveal key={s.value} className="py-8 sm:px-6 sm:first:pl-0">
                  <div className="mono font-display text-[34px] font-semibold tracking-[-0.03em] text-ink-900">{s.value}</div>
                  <p className="mt-2 max-w-xs text-sm leading-6 text-ink-600">{s.label}</p>
                  <a href={SEBI_PROFIT} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-500 hover:text-rust-500">
                    SEBI profitability study, Aug 2026 <ArrowUpRight className="h-3 w-3" />
                  </a>
                </Reveal>
              ))}
            </div>
          </section>

          {/* INTERACTIVE PREVIEW */}
          <section id="demo" className="scroll-mt-20 py-20 sm:py-28">
            <div className="mx-auto grid w-full max-w-[1320px] gap-10 px-4 sm:px-8 lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:px-10">
              <Reveal>
                <div className="label">Try it here</div>
                <h2 className="mt-4 text-balance font-display text-[34px] font-semibold leading-[1.04] tracking-[-0.04em] sm:text-[44px]">What if you had stopped earlier?</h2>
                <p className="mt-5 max-w-md text-[15px] leading-7 text-ink-600">
                  These controls replay the 144-trade synthetic demo journal chronologically and filter it with the rules you choose. Every number on the right is calculated, not illustrated.
                </p>
                <div className="mt-8 space-y-5">
                  <label className="block">
                    <span className="flex justify-between text-sm font-semibold text-ink-800">
                      Daily trade limit <span className="mono text-rust-600">{cap} / day</span>
                    </span>
                    <input type="range" min={1} max={8} value={cap} onChange={(e) => setCap(Number(e.target.value))} className="mt-2 w-full accent-[rgb(var(--rust-500))]" />
                  </label>
                  <label className="block">
                    <span className="flex justify-between text-sm font-semibold text-ink-800">
                      Cooldown after a losing exit <span className="mono text-rust-600">{cooldown === 0 ? 'off' : `${cooldown} min`}</span>
                    </span>
                    <input type="range" min={0} max={90} step={5} value={cooldown} onChange={(e) => setCooldown(Number(e.target.value))} className="mt-2 w-full accent-[rgb(var(--rust-500))]" />
                  </label>
                  <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold text-ink-800">
                    <input type="checkbox" checked={lossCap} onChange={(e) => setLossCap(e.target.checked)} className="h-4 w-4 accent-[rgb(var(--rust-500))]" />
                    Stop for the day at a 2% loss ({compactMoney(DEFAULT_RULES.capital * 0.02)})
                  </label>
                </div>
              </Reveal>
              <Reveal className="rounded-[28px] border border-paper-line bg-paper-card p-5 shadow-lift sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-sm font-semibold text-ink-900">Original vs. rule-filtered · synthetic demo</div>
                  <div className="flex gap-4 text-[11px] text-ink-500">
                    <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-loss" /> As traded</span>
                    <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-rust-500" /> With rules</span>
                  </div>
                </div>
                <div className="mt-4">
                  <Sparkline a={sampled.map((p) => p.original)} b={sampled.map((p) => p.hypothetical)} />
                </div>
                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4" aria-live="polite">
                  {[
                    { l: 'Net as traded', v: signedMoney(sim.summary.originalNet), tone: sim.summary.originalNet >= 0 ? 'text-gain' : 'text-loss' },
                    { l: 'Net with rules', v: signedMoney(sim.summary.newNet), tone: sim.summary.newNet >= 0 ? 'text-gain' : 'text-loss' },
                    { l: 'Avoided losers', v: `${sim.summary.avoidedLosers} · ${compactMoney(sim.summary.avoidedLoss)}`, tone: 'text-gain' },
                    { l: 'Missed winners', v: `${sim.summary.missedWinners} · ${compactMoney(sim.summary.missedProfit)}`, tone: 'text-loss' },
                  ].map((k) => (
                    <div key={k.l} className="rounded-xl border border-paper-line bg-paper-soft/60 p-3">
                      <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-500">{k.l}</div>
                      <div className={cn('mono mt-1 text-[15px] font-semibold', k.tone)}>{k.v}</div>
                    </div>
                  ))}
                </div>
                <p className="mt-4 text-[11px] leading-5 text-ink-500">
                  Mechanical filter over recorded trades, not proof the rules would have produced this result. Open the app for the trade-level table, Monte Carlo and stress tests.
                </p>
              </Reveal>
            </div>
          </section>

          {/* HOW IT WORKS */}
          <section id="how" className="scroll-mt-20 border-y border-paper-line bg-paper-soft py-20 sm:py-28">
            <div className="mx-auto w-full max-w-[1320px] px-4 sm:px-8 lg:px-10">
              <Reveal className="max-w-2xl">
                <div className="label">How it works</div>
                <h2 className="mt-4 font-display text-[34px] font-semibold leading-[1.04] tracking-[-0.04em] sm:text-[44px]">Import → Understand → Reflect → Simulate → Improve.</h2>
              </Reveal>
              <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                {STEPS.map((s) => (
                  <Reveal key={s.n} className="rounded-2xl border border-paper-line bg-paper-card p-5 transition duration-200 hover:-translate-y-1 hover:border-rust-300/50">
                    <div className="mono text-xs text-rust-500">{s.n}</div>
                    <h3 className="mt-6 font-display text-lg font-semibold tracking-[-0.02em]">{s.t}</h3>
                    <p className="mt-2 text-[13px] leading-6 text-ink-600">{s.b}</p>
                  </Reveal>
                ))}
              </div>
            </div>
          </section>

          {/* PRODUCT */}
          <section id="product" className="scroll-mt-20 py-20 sm:py-28">
            <div className="mx-auto w-full max-w-[1320px] px-4 sm:px-8 lg:px-10">
              <Reveal className="flex flex-wrap items-end justify-between gap-6">
                <div className="max-w-2xl">
                  <div className="label">Product</div>
                  <h2 className="mt-4 font-display text-[34px] font-semibold leading-[1.04] tracking-[-0.04em] sm:text-[44px]">Built to be checked, not believed.</h2>
                </div>
                <Link to="/app/methodology" className="inline-flex items-center gap-1.5 text-sm font-semibold text-rust-600 hover:text-rust-500">
                  Read the methodology <ArrowRight className="h-4 w-4" />
                </Link>
              </Reveal>
              <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {FEATURES.map((f) => (
                  <Reveal key={f.title} className="group rounded-2xl border border-paper-line bg-paper-card p-6 transition duration-200 hover:border-rust-300/50 hover:shadow-lift">
                    <div className="flex items-center justify-between">
                      <span className="grid h-10 w-10 place-items-center rounded-xl bg-rust-50 text-rust-600 transition group-hover:bg-rust-500 group-hover:text-on-accent">
                        <f.icon className="h-5 w-5" strokeWidth={1.8} />
                      </span>
                      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-500">{f.tag}</span>
                    </div>
                    <h3 className="mt-6 font-display text-[17px] font-semibold tracking-[-0.015em]">{f.title}</h3>
                    <p className="mt-2 text-[13px] leading-6 text-ink-600">{f.body}</p>
                  </Reveal>
                ))}
              </div>
            </div>
          </section>

          {/* EVIDENCE EXAMPLE */}
          <section id="evidence" className="scroll-mt-20 border-y border-paper-line bg-paper-soft py-20 sm:py-28">
            <div className="mx-auto grid w-full max-w-[1320px] gap-10 px-4 sm:px-8 lg:grid-cols-2 lg:items-center lg:px-10">
              <Reveal>
                <div className="label">Explainable by construction</div>
                <h2 className="mt-4 font-display text-[34px] font-semibold leading-[1.04] tracking-[-0.04em] sm:text-[44px]">Every flag shows its working.</h2>
                <p className="mt-5 max-w-md text-[15px] leading-7 text-ink-600">
                  Observed value, your own baseline, the sample size, the method and the trade IDs. Evidence of a pattern is not proof of an emotion, and the app says so.
                </p>
              </Reveal>
              <Reveal className="rounded-[28px] border border-paper-line bg-paper-card p-6 shadow-lift">
                <div className="text-sm font-semibold text-ink-900">Why was it flagged?</div>
                <div className="mt-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-gold">Size within 30 min of a losing exit</div>
                <div className="mono mt-2 text-3xl font-semibold text-ink-900">
                  {evidence.lift >= 0 ? '+' : ''}
                  {evidence.lift.toFixed(0)}% <span className="text-base font-medium text-ink-500">planned risk vs baseline</span>
                </div>
                <dl className="mt-4 grid grid-cols-3 gap-3 text-[12px]">
                  <div>
                    <dt className="text-ink-500">Observed median</dt>
                    <dd className="mono font-semibold text-ink-900">{money(evidence.obs)}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-500">Baseline median</dt>
                    <dd className="mono font-semibold text-ink-900">{money(evidence.base)}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-500">Matching trades</dt>
                    <dd className="mono font-semibold text-ink-900">{evidence.n}</dd>
                  </div>
                </dl>
                <div className="mt-4 space-y-2">
                  {evidence.ids.map((t) => (
                    <div key={t.id} className="flex justify-between rounded-lg border border-paper-line bg-paper-soft/60 px-3 py-2 text-[12px]">
                      <span className="mono text-ink-700">{t.id}</span>
                      <span className="mono text-ink-500">{t.time}</span>
                    </div>
                  ))}
                </div>
                <p className="mt-4 text-[11px] text-ink-500">Method: median comparison against all other trades · computed live from the synthetic demo · evidence ≠ proof of emotion.</p>
              </Reveal>
            </div>
          </section>

          {/* COMPARISON + PRIVACY */}
          <section className="py-20 sm:py-28">
            <div className="mx-auto grid w-full max-w-[1320px] gap-10 px-4 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-center lg:px-10">
              <Reveal>
                <div className="label">Positioning</div>
                <h2 className="mt-4 font-display text-[34px] font-semibold leading-[1.04] tracking-[-0.04em] sm:text-[42px]">Between the trade and the journal.</h2>
                <ul className="mt-6 space-y-3 text-[14px] text-ink-600">
                  <li className="flex gap-2"><Lock className="mt-0.5 h-4 w-4 shrink-0 text-rust-500" /> Trades, notes and rules stay in this browser. No account, no server, no tracking.</li>
                  <li className="flex gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-rust-500" /> No order execution, no stock tips, no return promises.</li>
                  <li className="flex gap-2"><NotebookPen className="mt-0.5 h-4 w-4 shrink-0 text-rust-500" /> Export or delete everything from Settings at any time.</li>
                </ul>
              </Reveal>
              <Reveal className="overflow-x-auto rounded-2xl border border-paper-line bg-paper-card">
                <table className="w-full min-w-[520px] text-left">
                  <thead>
                    <tr className="border-b border-paper-line">
                      <th scope="col" className="px-5 py-3.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-500">Capability</th>
                      <th scope="col" className="px-4 py-3.5 text-center text-[11px] font-semibold text-ink-500">Typical global journal</th>
                      <th scope="col" className="px-4 py-3.5 text-center text-[11px] font-semibold text-ink-500">Broker report</th>
                      <th scope="col" className="bg-rust-50 px-4 py-3.5 text-center text-[11px] font-semibold uppercase tracking-[0.08em] text-rust-700">VIRAAM</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-paper-line/70">
                    {COMPARISON.map((row) => (
                      <tr key={row.label}>
                        <th scope="row" className="px-5 py-3 text-[13px] font-normal text-ink-700">{row.label}</th>
                        <td className="px-4 py-3 text-center"><Cell value={row.global} /></td>
                        <td className="px-4 py-3 text-center"><Cell value={row.broker} /></td>
                        <td className="bg-rust-50/60 px-4 py-3 text-center"><Cell value={row.viraam} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="border-t border-paper-line px-5 py-3 text-[10px] text-ink-500">Directional comparison based on docs/COMPETITORS.md (verified 2026-11-28). Products change; check each vendor.</p>
              </Reveal>
            </div>
          </section>

          {/* FAQ */}
          <section id="faq" className="scroll-mt-20 border-t border-paper-line bg-paper-soft py-20 sm:py-24">
            <div className="mx-auto grid w-full max-w-[1320px] gap-10 px-4 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:px-10">
              <div>
                <div className="label">Questions</div>
                <h2 className="mt-4 font-display text-3xl font-semibold tracking-[-0.035em]">Before you explore.</h2>
                <p className="mt-4 max-w-sm text-sm leading-6 text-ink-600">VIRAAM is deliberately narrow. It is not a broker, a signal service or an investment adviser.</p>
              </div>
              <div className="rounded-2xl border border-paper-line bg-paper-card px-6 py-2">
                {[
                  { q: 'Does VIRAAM place trades or connect to my broker?', a: 'No. There is no broker API, order permission or execution path. You import a CSV or type a trade. VIRAAM never holds funds and cannot place, modify or close an order.' },
                  { q: 'What is rule-based, statistical and machine learning here?', a: 'Rules: your limits (risk, daily loss, trade cap, hours, stop, R:R, streak). Statistical: baselines, z-scores and the discipline score. Machine learning: an unsupervised Isolation Forest trained in your browser on pre-trade context with a chronological split. Each insight says which one produced it. No language model is used.' },
                  { q: 'How accurate are the charges?', a: 'Statutory and exchange components (STT, NSE transaction charge, SEBI fee, stamp duty, GST) follow the NSE schedule as listed on zerodha.com/charges on 28 Nov 2026; brokerage uses Zerodha’s rates. If your file includes charges, those are used and compared with the calculation. Reconcile with your contract note.' },
                  { q: 'Where is my data stored?', a: 'In this browser’s localStorage. There is no server, analytics tracker or account. Export before clearing browser data. The demo is synthetic and labelled throughout.' },
                  { q: 'Can this guarantee better returns?', a: 'No. VIRAAM measures process and makes the cost of rule-breaking visible. It does not forecast prices, recommend securities or promise returns. Trading in derivatives involves substantial risk of loss.' },
                ].map((f) => (
                  <Disclosure key={f.q} summary={f.q}>
                    {f.a}
                  </Disclosure>
                ))}
              </div>
            </div>
          </section>

          {/* FINAL CTA */}
          <section className="relative overflow-hidden py-24 sm:py-32">
            <div className="hero-grid absolute inset-0 opacity-50" aria-hidden="true" />
            <div className="absolute left-1/2 top-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-rust-500/15 blur-[100px]" aria-hidden="true" />
            <div className="relative mx-auto max-w-3xl px-4 text-center sm:px-8">
              <div className="label">One click · no sign-up · no API key</div>
              <h2 className="mt-4 text-balance font-display text-[38px] font-semibold leading-[1.02] tracking-[-0.045em] sm:text-[56px]">Pause. Reflect. Trade with discipline.</h2>
              <p className="mx-auto mt-5 max-w-xl text-[15px] leading-7 text-ink-600">Open a 90-day synthetic journal, inspect the evidence, replay it under a loss cap, then import your own tradebook.</p>
              <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <LaunchCta />
                <Link to="/app/import" className="inline-flex h-14 items-center gap-2 rounded-2xl border border-paper-line px-6 text-[15px] font-semibold text-ink-800 transition hover:border-ink-500 sm:h-16">
                  <Upload className="h-4 w-4" /> Import my trades
                </Link>
              </div>
            </div>
          </section>
        </main>

        <footer className="border-t border-paper-line py-10">
          <div className="mx-auto flex w-full max-w-[1320px] flex-col gap-4 px-4 text-[12px] text-ink-500 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10">
            <div className="flex items-center gap-3">
              <Logo dark />
              <span>Working name; trademark not cleared.</span>
            </div>
            <p className="max-w-xl">Decision support only. Not investment advice. Demo data is synthetic. Market statistics link to their SEBI sources.</p>
            <a href="https://github.com/mohit-gautam7/viraam" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-ink-900">
              Source <ArrowUpRight className="h-3 w-3" />
            </a>
          </div>
        </footer>
      </div>
  );
}

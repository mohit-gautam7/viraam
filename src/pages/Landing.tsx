import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Check,
  CircleSlash,
  FlaskConical,
  Lock,
  Menu,
  NotebookPen,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { HeroArt } from '../components/HeroArt';
import { Badge, Disclosure } from '../components/ui';
import { cn } from '../lib/cn';

const NAV_LINKS = [
  { href: '#problem', label: 'The gap' },
  { href: '#method', label: 'How it works' },
  { href: '#product', label: 'Product' },
  { href: '#pricing', label: 'Pricing' },
];

const FEATURES = [
  {
    icon: ShieldCheck,
    n: '01',
    title: 'A risk check before entry',
    body: 'Enter price, stop and target. Viraam returns rupee risk, position size, R:R and a pass / caution / block verdict against your own daily limits.',
    tag: 'Pre-trade',
  },
  {
    icon: BarChart3,
    n: '02',
    title: 'Behaviour, priced in rupees',
    body: 'Revenge sequences, overtrading, moved stops and expiry-day activity — each with the trades behind it and an honest confidence note.',
    tag: 'Analytics',
  },
  {
    icon: Upload,
    n: '03',
    title: 'CSV in. No broker keys.',
    body: 'Start with a Zerodha tradebook or our plain template. Import, validate and edit without handing over order permissions or credentials.',
    tag: 'Data',
  },
  {
    icon: Sparkles,
    n: '04',
    title: 'An assistant that shows its work',
    body: 'Ask why the month was red. Get a deterministic answer built from filtered trades, with the calculation shown — no market calls, no tips, no API key.',
    tag: 'Explainable',
  },
  {
    icon: FlaskConical,
    n: '05',
    title: 'A scenario lab for the edge',
    body: 'Stress-test win rate, R:R, costs and risk per trade. See the median path, the 10th percentile and the probability of a 20% drawdown.',
    tag: 'Planning',
  },
  {
    icon: NotebookPen,
    n: '06',
    title: 'A weekly review that ends in one change',
    body: 'The week’s evidence, the cost of broken rules, and one focus for next week. Not a dashboard you admire — a loop you close.',
    tag: 'Ritual',
  },
];

const COMPARISON = [
  { label: 'Works without a broker login', global: false, broker: true, viraam: true },
  { label: 'Net P&L after Indian costs', global: 'Varies', broker: 'Gross focus', viraam: true },
  { label: 'Checks your own rules before entry', global: false, broker: false, viraam: true },
  { label: 'Evidence-linked behaviour review', global: 'Partial', broker: false, viraam: true },
  { label: 'Data stays on your device', global: false, broker: false, viraam: true },
  { label: 'Rupee-first pricing', global: false, broker: true, viraam: true },
];

function Cell({ value, dark = false }: { value: boolean | string; dark?: boolean }) {
  if (value === true) return <Check className={cn('mx-auto h-4 w-4', dark ? 'text-teal-300' : 'text-teal-600')} />;
  if (value === false) return <X className={cn('mx-auto h-4 w-4', dark ? 'text-paper-soft/20' : 'text-ink-300')} />;
  return <span className={cn('text-[10px]', dark ? 'text-paper-soft/45' : 'text-ink-500')}>{value}</span>;
}

export default function Landing() {
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen bg-ink-950 text-paper-soft">
      <header className="sticky top-0 z-40 border-b border-paper-soft/[0.08] bg-ink-950/85 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] w-full max-w-[1320px] items-center justify-between gap-6 px-5 sm:px-8 lg:px-10">
          <Link to="/" aria-label="Viraam home">
            <Logo dark />
          </Link>
          <nav className="hidden items-center gap-7 md:flex" aria-label="Primary">
            {NAV_LINKS.map((l) => (
              <a key={l.href} href={l.href} className="text-[12px] font-medium text-paper-soft/55 transition hover:text-paper-soft">
                {l.label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2.5">
            <Link to="/app?demo=1" className="hidden items-center gap-1.5 text-[12px] font-semibold text-paper-soft/70 transition hover:text-paper-soft sm:flex">
              Open app
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <Link to="/app?demo=1" className="btn bg-paper-soft !px-4 !py-2 text-xs text-ink-900 hover:bg-white">
              Try the live demo
            </Link>
            <button
              type="button"
              className="grid h-9 w-9 place-items-center rounded-lg border border-paper-soft/15 md:hidden"
              onClick={() => setOpen((o) => !o)}
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-expanded={open}
            >
              {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>
        {open && (
          <nav className="border-t border-paper-soft/10 px-5 py-4 md:hidden" aria-label="Mobile">
            {NAV_LINKS.map((l) => (
              <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="block py-2.5 text-sm text-paper-soft/70">
                {l.label}
              </a>
            ))}
          </nav>
        )}
      </header>

      <main>
        <section className="grain relative overflow-hidden">
          <div className="absolute inset-0 hero-grid opacity-40" aria-hidden="true" />
          <div className="absolute -left-40 top-24 h-[420px] w-[420px] rounded-full bg-teal-600/10 blur-[100px]" aria-hidden="true" />
          <div className="relative mx-auto grid w-full max-w-[1320px] items-center gap-12 px-5 pb-16 pt-14 sm:px-8 sm:pb-20 sm:pt-20 lg:grid-cols-[1.02fr_0.98fr] lg:gap-14 lg:px-10 lg:pb-24 lg:pt-24">
            <div>
              <div className="mb-6 flex flex-wrap items-center gap-2">
                <Badge tone="dark" className="!border-paper-soft/15 !bg-paper-soft/[0.06] !text-paper-soft/65">
                  <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-teal-300" />
                  India-first · local-only
                </Badge>
                <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-paper-soft/35">Decision support, not stock tips</span>
              </div>
              <h1 className="max-w-[650px] text-balance font-display text-[44px] font-semibold leading-[0.98] tracking-[-0.045em] text-paper-soft sm:text-[58px] lg:text-[64px]">
                Your strategy isn’t the problem. <span className="text-rust-300">The moment before you click is.</span>
              </h1>
              <p className="mt-6 max-w-[520px] text-[15px] leading-7 text-paper-soft/60 sm:text-[16px]">
                Viraam is a trading discipline workspace for Indian retail traders. It checks the trade against your own rules, shows what broken discipline costs in rupees, and turns the week into one honest change.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link to="/app?demo=1" className="btn-rust group !px-6 !py-3.5">
                  Open the 90-day demo
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
                <a href="#method" className="btn !border !border-paper-soft/15 !px-6 !py-3.5 text-paper-soft/75 hover:border-paper-soft/30 hover:text-paper-soft">
                  See the method
                </a>
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] text-paper-soft/35">
                <span className="flex items-center gap-1.5"><Lock className="h-3 w-3" /> No sign-up</span>
                <span className="flex items-center gap-1.5"><CircleSlash className="h-3 w-3" /> No broker credentials</span>
                <span className="flex items-center gap-1.5"><Check className="h-3 w-3" /> Synthetic demo data labelled</span>
              </div>
            </div>
            <div className="relative">
              <HeroArt />
              <div className="absolute -left-3 -top-3 hidden rotate-[-4deg] rounded-xl border border-paper-soft/15 bg-ink-900/90 px-3.5 py-2.5 shadow-lift backdrop-blur sm:block">
                <div className="text-[8px] font-semibold uppercase tracking-[0.14em] text-paper-soft/40">Pre-trade check</div>
                <div className="mt-1 flex items-center gap-2 text-[11px] font-semibold text-paper-soft">
                  <span className="h-1.5 w-1.5 rounded-full bg-loss" /> Blocked — daily stop hit
                </div>
              </div>
            </div>
          </div>

          <div className="relative border-t border-paper-soft/[0.08]">
            <div className="mx-auto grid w-full max-w-[1320px] divide-y divide-paper-soft/[0.08] px-5 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:px-8 lg:px-10">
              {[
                { value: '87.7%', label: 'of individual F&O traders lost money in FY26', source: 'SEBI, Aug 2026' },
                { value: '₹91,685 cr', label: 'aggregate net loss, even as traders exited', source: 'SEBI profitability study' },
                { value: '90–92%', label: 'of continuing prior-year losers lost again', source: 'SEBI behaviour study' },
              ].map((s) => (
                <div key={s.value} className="py-6 sm:px-6 sm:first:pl-0 sm:last:pr-0">
                  <div className="font-display text-[30px] font-semibold tracking-[-0.035em] text-paper-soft">{s.value}</div>
                  <div className="mt-1 max-w-[260px] text-[11px] leading-5 text-paper-soft/45">{s.label}</div>
                  <div className="mt-1.5 text-[9px] uppercase tracking-[0.12em] text-paper-soft/25">{s.source}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="problem" className="scroll-mt-20 bg-paper py-20 text-ink-900 sm:py-28">
          <div className="mx-auto w-full max-w-[1320px] px-5 sm:px-8 lg:px-10">
            <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
              <div>
                <div className="label">The gap</div>
                <h2 className="mt-4 text-balance font-display text-[36px] font-semibold leading-[1.02] tracking-[-0.04em] sm:text-[46px]">
                  Retail traders are not short of information. They are short of a pause.
                </h2>
                <p className="mt-6 max-w-lg text-[15px] leading-7 text-ink-600">
                  Brokers show you what happened. Global journals show you what happened last month. Neither is present at the moment you are about to size up after a loss — the exact moment your rules matter most.
                </p>
                <div className="mt-8 rounded-2xl border border-paper-line bg-paper-card p-5">
                  <p className="text-sm leading-6 text-ink-700">
                    “The rules were clear before the session. Following them under pressure is the hard part.”
                  </p>
                  <p className="mt-3 text-[10px] uppercase tracking-[0.12em] text-ink-500">The behaviour every discipline tool exists to solve</p>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {[
                  { k: '₹26,000', t: 'Average transaction cost per F&O trader in FY24', s: 'SEBI study, Sep 2024' },
                  { k: '92%', t: 'Share of aggregate individual losses from options', s: 'SEBI, FY26' },
                  { k: '43%', t: 'Share of F&O traders under 30 — with 89% loss incidence', s: 'SEBI, FY26' },
                  { k: '0.5%', t: 'Profitable in every year across a five-year window', s: 'SEBI study, FY22–24' },
                ].map((x) => (
                  <div key={x.k} className="card p-5">
                    <div className="font-display text-[34px] font-semibold tracking-[-0.04em] text-rust-600">{x.k}</div>
                    <p className="mt-2 text-xs leading-5 text-ink-700">{x.t}</p>
                    <p className="mt-3 text-[9px] uppercase tracking-[0.1em] text-ink-500">{x.s}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="method" className="scroll-mt-20 border-y border-paper-line bg-paper-soft py-20 sm:py-28">
          <div className="mx-auto w-full max-w-[1320px] px-5 sm:px-8 lg:px-10">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div>
                <div className="label">The method</div>
                <h2 className="mt-4 max-w-2xl font-display text-[36px] font-semibold leading-[1.03] tracking-[-0.04em] text-ink-900 sm:text-[46px]">
                  A four-step loop, built around the trade you are about to take.
                </h2>
              </div>
              <p className="max-w-sm text-sm leading-6 text-ink-500">
                No signal feeds. No order routing. No “AI” guessing at price. Just your trades, your rules and arithmetic you can inspect.
              </p>
            </div>
            <div className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-paper-line bg-paper-line sm:grid-cols-2 lg:grid-cols-4">
              {[
                { n: '01', t: 'Import', d: 'Drop a broker CSV or the Viraam template. Parse, validate and review before anything is saved.' },
                { n: '02', t: 'Set the guardrails', d: 'Capital, risk per trade, daily stop, max entries and trading window. Your rules, not ours.' },
                { n: '03', t: 'Check the entry', d: 'Size the position, see the rupee risk and R:R, and get a plain-language pass or block.' },
                { n: '04', t: 'Close the loop', d: 'Friday: what broke, what it cost, what single rule changes next week. Then repeat.' },
              ].map((s, i) => (
                <div key={s.n} className="relative bg-paper-card p-6 sm:p-7">
                  <div className="flex items-center justify-between">
                    <span className="mono text-[11px] font-semibold text-rust-600">{s.n}</span>
                    {i === 2 && <span className="rounded-full bg-teal-50 px-2 py-1 text-[9px] font-semibold uppercase tracking-wider text-teal-700">At entry</span>}
                  </div>
                  <h3 className="mt-8 font-display text-xl font-semibold tracking-[-0.02em] text-ink-900">{s.t}</h3>
                  <p className="mt-2.5 text-xs leading-6 text-ink-500">{s.d}</p>
                </div>
              ))}
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/app?demo=1" className="btn-primary">
                See the loop in the demo <ArrowRight className="h-4 w-4" />
              </Link>
              <span className="text-[11px] text-ink-500">Takes about 4 minutes to explore. No card, no email.</span>
            </div>
          </div>
        </section>

        <section id="product" className="scroll-mt-20 bg-ink-950 py-20 text-paper-soft sm:py-28">
          <div className="mx-auto w-full max-w-[1320px] px-5 sm:px-8 lg:px-10">
            <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-end">
              <div>
                <div className="label !text-paper-soft/35">Inside the product</div>
                <h2 className="mt-4 font-display text-[36px] font-semibold leading-[1.02] tracking-[-0.04em] sm:text-[46px]">
                  Six instruments. One decision loop.
                </h2>
                <p className="mt-5 max-w-md text-sm leading-7 text-paper-soft/50">
                  Every feature exists to make one of three things visible: the risk before entry, the cost of a broken rule, or the next honest change.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {FEATURES.map((f) => (
                  <div key={f.n} className="group rounded-2xl border border-paper-soft/10 bg-paper-soft/[0.035] p-5 transition hover:border-paper-soft/20 hover:bg-paper-soft/[0.06]">
                    <div className="flex items-center justify-between">
                      <f.icon className="h-[18px] w-[18px] text-rust-300" strokeWidth={1.7} />
                      <span className="text-[9px] uppercase tracking-[0.12em] text-paper-soft/25">{f.tag}</span>
                    </div>
                    <h3 className="mt-5 font-display text-[17px] font-semibold tracking-[-0.015em] text-paper-soft">{f.title}</h3>
                    <p className="mt-2 text-[11.5px] leading-[1.7] text-paper-soft/45">{f.body}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-16 overflow-hidden rounded-[26px] border border-paper-soft/10 bg-[#0d1218] shadow-[0_30px_80px_rgba(0,0,0,0.45)]">
              <div className="flex h-9 items-center gap-2 border-b border-paper-soft/10 px-4">
                <span className="h-2 w-2 rounded-full bg-rust-400/70" />
                <span className="h-2 w-2 rounded-full bg-gold/60" />
                <span className="h-2 w-2 rounded-full bg-teal-400/60" />
                <div className="mx-auto rounded-md bg-paper-soft/[0.06] px-4 py-1 text-[8px] text-paper-soft/35">viraam.app / dashboard</div>
              </div>
              <div className="grid min-h-[360px] grid-cols-1 sm:grid-cols-[170px_1fr]">
                <div className="hidden border-r border-paper-soft/[0.07] p-4 sm:block">
                  <div className="text-[10px] font-semibold tracking-[-0.01em] text-paper-soft/80">Aarav’s desk</div>
                  <div className="mt-4 space-y-1.5">
                    {['Dashboard', 'Risk check', 'Behaviour', 'Assistant', 'Journal', 'Scenario lab'].map((x, i) => (
                      <div key={x} className={cn('rounded-md px-2.5 py-1.5 text-[9px]', i === 0 ? 'bg-paper-soft/10 text-paper-soft/80' : 'text-paper-soft/30')}>{x}</div>
                    ))}
                  </div>
                  <div className="mt-8 rounded-lg border border-paper-soft/10 bg-paper-soft/[0.04] p-2.5">
                    <div className="text-[7px] uppercase tracking-[0.12em] text-paper-soft/30">Discipline score</div>
                    <div className="mt-1 text-lg font-semibold text-paper-soft">68<span className="text-[9px] text-paper-soft/30">/100</span></div>
                    <div className="mt-1.5 h-0.5 overflow-hidden rounded bg-paper-soft/10"><div className="h-full w-[68%] bg-rust-400" /></div>
                  </div>
                </div>
                <div className="p-4 sm:p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[8px] uppercase tracking-[0.12em] text-paper-soft/30">Dashboard</div>
                      <div className="mt-1 text-sm font-semibold text-paper-soft">The week in evidence</div>
                    </div>
                    <div className="rounded-full border border-paper-soft/15 px-2.5 py-1 text-[7px] text-paper-soft/40">Synthetic demo</div>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[
                      { l: 'Net P&L', v: '−₹18,640', c: 'text-rust-300' },
                      { l: 'Win rate', v: '43.2%', c: 'text-paper-soft' },
                      { l: 'Rule breaches', v: '54', c: 'text-gold' },
                      { l: 'Cost drag', v: '₹22,180', c: 'text-rust-300' },
                    ].map((s) => (
                      <div key={s.l} className="rounded-lg border border-paper-soft/[0.08] bg-paper-soft/[0.035] p-2.5">
                        <div className="text-[7px] uppercase tracking-[0.1em] text-paper-soft/30">{s.l}</div>
                        <div className={cn('mono mt-1.5 text-[13px] font-semibold', s.c)}>{s.v}</div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 rounded-xl border border-paper-soft/[0.08] bg-paper-soft/[0.025] p-3">
                    <div className="flex items-center justify-between">
                      <div className="text-[8px] uppercase tracking-[0.12em] text-paper-soft/30">Realised equity · 90 days</div>
                      <div className="text-[7px] text-paper-soft/20">costs included</div>
                    </div>
                    <svg viewBox="0 0 560 110" className="mt-3 h-[100px] w-full" preserveAspectRatio="none" aria-hidden="true">
                      <defs>
                        <linearGradient id="previewFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#6DBBAA" stopOpacity="0.22" />
                          <stop offset="100%" stopColor="#6DBBAA" stopOpacity="0" />
                        </linearGradient>
                      </defs>
                      <path d="M0,24 C30,22 42,38 72,34 C103,30 112,52 148,46 C184,40 196,57 228,54 C260,51 276,36 304,43 C332,50 348,68 380,63 C412,58 426,78 458,73 C490,68 512,86 560,80 L560,110 L0,110 Z" fill="url(#previewFill)" />
                      <path d="M0,24 C30,22 42,38 72,34 C103,30 112,52 148,46 C184,40 196,57 228,54 C260,51 276,36 304,43 C332,50 348,68 380,63 C412,58 426,78 458,73 C490,68 512,86 560,80" fill="none" stroke="#6DBBAA" strokeWidth="1.6" />
                      <line x1="0" y1="24" x2="560" y2="24" stroke="#F6F2E9" strokeOpacity="0.1" strokeDasharray="3 4" />
                    </svg>
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {[
                      { t: 'Revenge trading', v: '−₹14,820', n: '11 trades' },
                      { t: 'Overtrading after 2 losses', v: '−₹9,360', n: '19 trades' },
                    ].map((p) => (
                      <div key={p.t} className="rounded-lg border border-paper-soft/[0.08] bg-paper-soft/[0.025] p-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[8px] text-paper-soft/50">{p.t}</span>
                          <span className="mono text-[9px] font-semibold text-rust-300">{p.v}</span>
                        </div>
                        <div className="mt-1 text-[7px] text-paper-soft/25">{p.n}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            <p className="mt-3 text-center text-[9px] text-paper-soft/25">Product preview uses the same deterministic synthetic dataset as the live demo. Figures are illustrative, not performance claims.</p>
          </div>
        </section>

        <section className="bg-paper py-20 text-ink-900 sm:py-28">
          <div className="mx-auto w-full max-w-[1320px] px-5 sm:px-8 lg:px-10">
            <div className="grid gap-12 lg:grid-cols-2 lg:gap-20">
              <div>
                <div className="label">India-first, on purpose</div>
                <h2 className="mt-4 font-display text-[36px] font-semibold leading-[1.02] tracking-[-0.04em] sm:text-[46px]">
                  Built for the costs, instruments and expiry days you actually trade.
                </h2>
                <p className="mt-6 max-w-lg text-[15px] leading-7 text-ink-600">
                  A US journal can show a beautiful equity curve and still miss why an NSE options trader is red. Viraam starts from net rupees, lot sizes, STT/GST and the habits that show up around expiry.
                </p>
                <div className="mt-8 flex flex-wrap gap-2">
                  {['NSE F&O', 'Zerodha CSV', 'Net of costs', 'Lot-aware sizing', 'Rupee pricing', 'Local storage'].map((x) => (
                    <span key={x} className="rounded-full border border-paper-line bg-paper-card px-3 py-1.5 text-[11px] font-medium text-ink-600">{x}</span>
                  ))}
                </div>
                <Link to="/app?demo=1" className="mt-8 inline-flex items-center gap-1.5 text-sm font-semibold text-rust-700 hover:text-rust-800">
                  Open the India-first demo <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>
              <div className="rounded-2xl border border-paper-line bg-paper-card p-6 shadow-card sm:p-8">
                <div className="label">A worked example</div>
                <h3 className="mt-3 font-display text-xl font-semibold tracking-[-0.02em]">The trade looked +₹4,200. It wasn’t.</h3>
                <div className="mt-5 space-y-3">
                  {[
                    { l: 'Gross option premium gain', v: '+₹4,200', tone: 'gain' },
                    { l: 'Brokerage + STT + exchange + GST', v: '−₹1,180', tone: 'loss' },
                    { l: 'Net realised', v: '+₹3,020', tone: 'gain' },
                    { l: 'Risk taken to make it (1.8% of capital)', v: '₹9,000', tone: '' },
                  ].map((r) => (
                    <div key={r.l} className="flex items-center justify-between gap-4 border-b border-paper-line/70 pb-3 last:border-0 last:pb-0">
                      <span className="text-xs text-ink-500">{r.l}</span>
                      <span className={cn('mono text-sm font-semibold', r.tone === 'gain' ? 'text-gain' : r.tone === 'loss' ? 'text-loss' : 'text-ink-900')}>{r.v}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-5 rounded-xl bg-rust-50 p-4 text-[11px] leading-5 text-rust-800">
                  The trade earned 0.34R after costs, not 0.47R. Over 20 trades, that gap is ₹3,200 — enough to turn a “profitable” month red.
                </div>
                <p className="mt-3 text-[9px] leading-4 text-ink-500">Illustrative arithmetic. Your actual charges depend on broker, segment and turnover; always reconcile with the contract note.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-paper-line bg-paper-soft py-20 text-ink-900 sm:py-28">
          <div className="mx-auto w-full max-w-[1320px] px-5 sm:px-8 lg:px-10">
            <div className="grid gap-10 lg:grid-cols-[0.75fr_1.25fr] lg:items-center">
              <div>
                <div className="label">Positioning</div>
                <h2 className="mt-4 font-display text-[36px] font-semibold leading-[1.02] tracking-[-0.04em] sm:text-[44px]">
                  Not another performance dashboard.
                </h2>
                <p className="mt-5 max-w-md text-sm leading-7 text-ink-500">
                  Viraam sits between the trade and the journal. The comparison is directional, not a feature checklist against every product in the market.
                </p>
                <p className="mt-4 text-[10px] leading-5 text-ink-500">
                  “Typical global journal” reflects the US-first products reviewed in the research file. Broker reports vary by broker.
                </p>
              </div>
              <div className="overflow-x-auto rounded-2xl border border-paper-line bg-paper-card">
                <table className="w-full min-w-[540px] text-left">
                  <thead>
                    <tr className="border-b border-paper-line bg-paper-soft/70">
                      <th className="px-5 py-3.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-500">Capability</th>
                      <th className="px-4 py-3.5 text-center text-[10px] font-semibold text-ink-500">Global journal</th>
                      <th className="px-4 py-3.5 text-center text-[10px] font-semibold text-ink-500">Broker report</th>
                      <th className="bg-ink-900 px-4 py-3.5 text-center text-[10px] font-semibold uppercase tracking-[0.08em] text-paper-soft">Viraam</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-paper-line/70">
                    {COMPARISON.map((row) => (
                      <tr key={row.label}>
                        <td className="px-5 py-3 text-xs text-ink-700">{row.label}</td>
                        <td className="px-4 py-3 text-center"><div className="flex justify-center">{typeof row.global === 'boolean' ? <Cell value={row.global} /> : <span className="text-[10px] text-ink-500">{row.global}</span>}</div></td>
                        <td className="px-4 py-3 text-center"><div className="flex justify-center">{typeof row.broker === 'boolean' ? <Cell value={row.broker} /> : <span className="text-[10px] text-ink-500">{row.broker}</span>}</div></td>
                        <td className="bg-ink-900 px-4 py-3 text-center"><Cell value={row.viraam} dark /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        <section id="pricing" className="scroll-mt-20 bg-paper py-20 text-ink-900 sm:py-28">
          <div className="mx-auto w-full max-w-[1320px] px-5 sm:px-8 lg:px-10">
            <div className="mx-auto max-w-2xl text-center">
              <div className="label">Pricing hypothesis</div>
              <h2 className="mt-4 font-display text-[36px] font-semibold leading-[1.02] tracking-[-0.04em] sm:text-[46px]">
                Free to see the truth. ₹299 to work on it every week.
              </h2>
              <p className="mt-5 text-sm leading-7 text-ink-500">
                The price is a hypothesis for this assignment, not a live charge. It sits below a single avoidable oversized loss and below most global journals.
              </p>
            </div>
            <div className="mx-auto mt-12 grid max-w-4xl gap-4 md:grid-cols-2">
              <div className="card p-7">
                <div className="flex items-center justify-between">
                  <span className="label">Free</span>
                  <Badge>Forever</Badge>
                </div>
                <div className="mt-5 flex items-end gap-1">
                  <span className="font-display text-4xl font-semibold tracking-[-0.04em]">₹0</span>
                  <span className="pb-1 text-xs text-ink-500">/ month</span>
                </div>
                <p className="mt-3 text-xs leading-5 text-ink-500">Enough to test the loop with one account and one rule.</p>
                <ul className="mt-6 space-y-3">
                  {['90-day demo journal', 'CSV import + manual entry', 'Dashboard and equity curve', 'Pre-trade risk checker', 'One custom guardrail', 'Local export and delete'].map((x) => (
                    <li key={x} className="flex items-start gap-2 text-xs text-ink-600"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600" />{x}</li>
                  ))}
                </ul>
                <Link to="/app?demo=1" className="btn-ghost mt-7 w-full">Try the free workflow</Link>
              </div>
              <div className="relative overflow-hidden rounded-2xl border border-ink-800 bg-ink-950 p-7 text-paper-soft shadow-lift">
                <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-rust-500/20 blur-3xl" aria-hidden="true" />
                <div className="flex items-center justify-between">
                  <span className="label !text-paper-soft/40">Pro</span>
                  <Badge tone="rust">₹299 / month</Badge>
                </div>
                <div className="mt-5 flex items-end gap-1">
                  <span className="font-display text-4xl font-semibold tracking-[-0.04em]">₹299</span>
                  <span className="pb-1 text-xs text-paper-soft/40">/ month</span>
                </div>
                <p className="mt-3 text-xs leading-5 text-paper-soft/45">For the trader who will do the Friday review. Annual hypothesis: ₹2,499.</p>
                <ul className="mt-6 space-y-3">
                  {['Everything in Free', 'Full behaviour fingerprint + evidence', 'Scenario lab with drawdown risk', 'Weekly review and one-rule plan', 'Unlimited history and exports', 'Priority roadmap access'].map((x) => (
                    <li key={x} className="flex items-start gap-2 text-xs text-paper-soft/65"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-300" />{x}</li>
                  ))}
                </ul>
                <Link to="/app?demo=1" className="btn-rust mt-7 w-full">Explore the Pro workflow</Link>
                <p className="mt-3 text-center text-[9px] text-paper-soft/30">No payment is collected in this prototype.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="border-t border-paper-line bg-paper-soft py-20 text-ink-900 sm:py-24">
          <div className="mx-auto grid w-full max-w-[1320px] gap-10 px-5 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:px-10">
            <div>
              <div className="label">Questions</div>
              <h2 className="mt-4 font-display text-3xl font-semibold tracking-[-0.035em]">Before you explore.</h2>
              <p className="mt-4 max-w-sm text-sm leading-6 text-ink-500">
                Viraam is deliberately narrow. It is not a broker, a signal service or an investment adviser.
              </p>
            </div>
            <div className="rounded-2xl border border-paper-line bg-paper-card px-6 py-2">
              {[
                { q: 'Does Viraam place trades or connect to my broker?', a: 'No. There is no broker API, order permission or execution path. You import a CSV or type a trade. Viraam never holds funds and cannot place, modify or close an order.' },
                { q: 'Is the AI assistant actually AI?', a: 'It is a deterministic, rules-based analyst — not a language model and not a paid API. It routes your question to a fixed calculation over your trades, then shows the filter and evidence behind the answer. That makes it reproducible and private; it also means it cannot answer open-ended market questions.' },
                { q: 'Where is my data stored?', a: 'In localStorage in this browser. There is no server, analytics tracker or account. Export a CSV or JSON before clearing browser data. The demo is synthetic and labelled throughout.' },
                { q: 'Can this guarantee better returns?', a: 'No. No tool can. Viraam measures process and makes the cost of rule-breaking visible. It does not forecast prices, recommend securities or promise returns. Trading in derivatives involves substantial risk of loss.' },
                { q: 'Why ₹299?', a: 'It is a freemium hypothesis: free enough to build the journaling habit, paid enough to fund a focused product without advertising. It is below the monthly cost of most global journals and roughly one avoided oversized trade for a ₹5 lakh account. Validation is a next step, not a claim.' },
              ].map((f) => (
                <Disclosure key={f.q} summary={f.q}>
                  {f.a}
                </Disclosure>
              ))}
            </div>
          </div>
        </section>

        <section className="relative overflow-hidden bg-ink-950 py-20 text-paper-soft sm:py-28">
          <div className="absolute inset-0 hero-grid opacity-30" aria-hidden="true" />
          <div className="absolute left-1/2 top-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-rust-500/15 blur-[90px]" aria-hidden="true" />
          <div className="relative mx-auto max-w-3xl px-5 text-center sm:px-8">
            <div className="label !text-paper-soft/35">One click, no sign-up</div>
            <h2 className="mt-4 text-balance font-display text-[38px] font-semibold leading-[1.02] tracking-[-0.045em] sm:text-[56px]">
              Meet the trader your journal has been describing.
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-sm leading-7 text-paper-soft/50">
              Open a 90-day synthetic journal, break a rule in the risk checker, ask the assistant why the month is red. Then decide whether the loop is worth building.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link to="/app?demo=1" className="btn-rust group !px-6 !py-3.5">
                Open the live demo <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <a href="#method" className="btn !border !border-paper-soft/15 !px-6 !py-3.5 text-paper-soft/70 hover:text-paper-soft">
                Read the method
              </a>
            </div>
            <p className="mt-5 text-[10px] text-paper-soft/30">No email. No card. No broker login. Data stays in your browser.</p>
          </div>
        </section>
      </main>

      <footer className="border-t border-paper-soft/10 bg-ink-950 pb-10 pt-12 text-paper-soft">
        <div className="mx-auto w-full max-w-[1320px] px-5 sm:px-8 lg:px-10">
          <div className="grid gap-10 md:grid-cols-[1.3fr_0.7fr_0.7fr]">
            <div>
              <Logo dark />
              <p className="mt-4 max-w-sm text-[11px] leading-6 text-paper-soft/35">
                An independent product prototype built for a Product Manager recruitment assignment. Viraam is a working name; a trademark and brand-conflict check is still required before launch.
              </p>
              <p className="mt-3 max-w-sm text-[10px] leading-5 text-paper-soft/25">
                Not a SEBI-registered investment adviser, research analyst or broker. Nothing here is investment advice. Synthetic data is used throughout the demo.
              </p>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-paper-soft/30">Product</div>
              <div className="mt-4 space-y-2.5 text-[11px] text-paper-soft/50">
                <Link to="/app?demo=1" className="block hover:text-paper-soft">Live demo</Link>
                <Link to="/app/methodology" className="block hover:text-paper-soft">Methodology</Link>
                <Link to="/app/settings" className="block hover:text-paper-soft">Privacy</Link>
                <a href="#pricing" className="block hover:text-paper-soft">Pricing hypothesis</a>
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-paper-soft/30">Primary sources</div>
              <div className="mt-4 space-y-2.5 text-[11px] text-paper-soft/50">
                <a href="https://www.sebi.gov.in/reports-and-statistics/research/aug-2026/profitability-of-individual-traders-in-the-equity-derivatives-segment-fy25-fy26_101580.html" target="_blank" rel="noreferrer" className="block hover:text-paper-soft">SEBI profitability FY25–26 ↗</a>
                <a href="https://www.sebi.gov.in/reports-and-statistics/research/aug-2026/trading-behaviour-of-individual-traders-in-the-equity-derivatives-segment-fy25-fy26_101579.html" target="_blank" rel="noreferrer" className="block hover:text-paper-soft">SEBI behaviour FY25–26 ↗</a>
                <a href="https://www.sebi.gov.in/reports-and-statistics/research/sep-2024/profitability-of-individual-traders-in-equity-derivatives-segment-fy22-fy24_86511.html" target="_blank" rel="noreferrer" className="block hover:text-paper-soft">SEBI FY22–24 ↗</a>
              </div>
            </div>
          </div>
          <div className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-paper-soft/10 pt-5 text-[9px] text-paper-soft/25">
            <span>© 2026 Viraam prototype. Built in India.</span>
            <span>SEBI data accessed 27 Nov 2026 · product figures are synthetic</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

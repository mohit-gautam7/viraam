import * as Dialog from '@radix-ui/react-dialog';
import {
  Activity,
  BarChart3,
  Bot,
  CalendarCheck,
  CalendarDays,
  ChevronRight,
  Database,
  FlaskConical,
  LayoutDashboard,
  Lock,
  Menu,
  Moon,
  PlayCircle,
  Search,
  Sun,
  NotebookPen,
  Settings,
  ShieldCheck,
  TrendingUp,
  Upload,
  X,
} from 'lucide-react';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { annotateTrades } from '../lib/rules';
import { computeAnalytics, lastNDays } from '../lib/analytics';
import { dateWithYear } from '../lib/format';
import { cn } from '../lib/cn';
import { useStore } from '../store/useStore';
import { Badge } from './ui';
import { Logo } from './Logo';
import { Onboarding } from './Onboarding';
import { CommandPalette } from './CommandPalette';
import { PauseBanner, StartPauseButton } from './Pause';

const NAV = [
  {
    group: 'Workspace',
    items: [
      { to: '/app/dashboard', label: 'Dashboard', icon: LayoutDashboard, simple: true },
      { to: '/app/import', label: 'Import & reconcile', icon: Upload, simple: true },
      { to: '/app/reports', label: 'Reports & calendar', icon: CalendarDays, simple: true },
      { to: '/app/risk-check', label: 'Risk check', icon: ShieldCheck, simple: true },
      { to: '/app/behaviour', label: 'Behaviour & ML', icon: Activity },
      { to: '/app/replay', label: 'Replay', icon: PlayCircle },
      { to: '/app/assistant', label: 'Assistant', icon: Bot, badge: 'Local' },
      { to: '/app/journal', label: 'Journal', icon: NotebookPen, simple: true },
    ],
  },
  {
    group: 'Improve',
    items: [
      { to: '/app/scenario', label: 'Scenario lab', icon: FlaskConical },
      { to: '/app/review', label: 'Weekly review', icon: CalendarCheck, simple: true },
      { to: '/app/methodology', label: 'Methodology', icon: BarChart3 },
      { to: '/app/market', label: 'Market context', icon: TrendingUp },
    ],
  },
];

const TITLES: Record<string, { title: string; sub: string }> = {
  '/app/dashboard': { title: 'Dashboard', sub: 'The week in evidence, not vibes.' },
  '/app/risk-check': { title: 'Risk check', sub: 'Check the trade against your rules before you click.' },
  '/app/behaviour': { title: 'Behaviour analytics', sub: 'Where discipline breaks — and what it costs.' },
  '/app/reports': { title: 'Reports', sub: 'Calendar, breakdowns and distributions — after charges.' },
  '/app/replay': { title: 'Replay & evidence', sub: 'Step through a session, trade by trade, with no future data.' },
  '/app/assistant': { title: 'Assistant', sub: 'Deterministic answers from your own trades, with citations.' },
  '/app/journal': { title: 'Trade journal', sub: 'Every decision, with the context that produced it.' },
  '/app/scenario': { title: 'Scenario lab', sub: 'Stress-test your edge before the market does.' },
  '/app/review': { title: 'Weekly review', sub: 'One week. One lesson. One change.' },
  '/app/methodology': { title: 'Methodology', sub: 'The rules behind every number in Viraam.' },
  '/app/market': { title: 'Market context', sub: 'Historical reference data — not live prices.' },
  '/app/settings': { title: 'Settings & privacy', sub: 'Your data, rules and guardrails.' },
  '/app/import': { title: 'Import trades', sub: 'Bring a CSV. Keep it on your device.' },
};

export function AppShell() {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const rules = useStore((s) => s.rules);
  const trades = useStore((s) => s.trades);
  const profile = useStore((s) => s.profile);
  const demoMode = useStore((s) => s.demoMode);
  const mode = useStore((s) => s.mode);
  const setMode = useStore((s) => s.setMode);
  const theme = useStore((s) => s.theme);
  const setTheme = useStore((s) => s.setTheme);
  const nav = useMemo(
    () => NAV.map((g) => ({ ...g, items: g.items.filter((i) => mode === 'advanced' || ('simple' in i && i.simple)) })).filter((g) => g.items.length > 0),
    [mode],
  );
  const routes = useMemo(() => [...NAV.flatMap((g) => g.items.map((i) => ({ to: i.to, label: i.label }))), { to: '/app/settings', label: 'Settings & privacy' }], []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    setMenuOpen(false);
  }, [location.pathname]);

  const meta = TITLES[location.pathname] ?? { title: 'Viraam', sub: 'Trading discipline, made visible.' };
  const analytics = useMemo(() => computeAnalytics(trades, annotateTrades(trades, rules), rules.capital), [trades, rules]);
  const week = useMemo(() => {
    const recent = lastNDays(analytics.all, 7);
    return {
      net: recent.reduce((s, t) => s + t.net, 0),
      breaches: recent.filter((t) => t.breaches.length > 0).length,
    };
  }, [analytics.all]);

  const renderSidebar = (onClose?: () => void) => (
    <div className="flex h-full flex-col bg-night text-snow">
      <div className="flex h-[76px] items-center justify-between px-5">
        <Link to="/" aria-label="Viraam home">
          <Logo dark />
        </Link>
        {onClose && (
          <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full text-snow/60 hover:bg-snow/10" aria-label="Close menu">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      <div className="mx-4 rounded-xl border border-snow/10 bg-snow/[0.04] p-3.5">
        <div className="flex items-center justify-between">
          <div className="label !text-snow/65">Discipline score</div>
          <span className="text-[9px] font-semibold uppercase tracking-[0.1em] text-rust-400">7 days</span>
        </div>
        <div className="mt-2">
          <div className="font-display text-2xl font-semibold tracking-[-0.04em] text-snow">
            {analytics.summary.totalTrades ? analytics.summary.disciplineScore : '—'}
            <span className="text-sm text-snow/60">/100</span>
          </div>
          <div className="mt-1 h-1 overflow-hidden rounded-full bg-snow/10">
            <div
              className="h-full rounded-full bg-rust-500 transition-all"
              style={{ width: `${analytics.summary.totalTrades ? analytics.summary.disciplineScore : 0}%` }}
            />
          </div>
          <div className="mt-1.5 text-[10px] text-snow/70">{week.breaches} rule-breaking trades this week</div>
        </div>
      </div>

      <nav className="mt-5 flex-1 overflow-y-auto px-3 pb-4 scroll-thin" aria-label="Main navigation">
        {nav.map((group) => (
          <div key={group.group} className="mb-5">
            <div className="px-3 pb-2 text-[9px] font-semibold uppercase tracking-[0.18em] text-snow/60">{group.group}</div>
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    cn(
                      'group flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13px] font-medium transition',
                      isActive ? 'bg-snow/[0.09] text-snow' : 'text-snow/75 hover:bg-snow/[0.05] hover:text-snow/90',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <item.icon className={cn('h-4 w-4', isActive ? 'text-rust-300' : 'text-snow/60 group-hover:text-snow/60')} strokeWidth={1.8} />
                      <span className="flex-1">{item.label}</span>
                      {item.badge && (
                        <span className="rounded border border-rust-400/30 bg-rust-400/10 px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-[0.08em] text-rust-400">{item.badge}</span>
                      )}
                      {isActive && <span className="h-1 w-1 rounded-full bg-rust-400" />}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-snow/10 p-3">
        <Link to="/app/settings" className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[12px] text-snow/75 transition hover:bg-snow/[0.05] hover:text-snow">
          <Settings className="h-4 w-4" />
          Settings &amp; privacy
          <ChevronRight className="ml-auto h-3.5 w-3.5 opacity-40" />
        </Link>
        <Link to="/app/import" className="mt-2 flex items-center gap-2.5 rounded-xl border border-snow/10 bg-snow/[0.04] p-3 transition hover:border-snow/20">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-rust-500 text-on-accent">
            <Upload className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[11px] font-semibold text-snow">Import my trades</span>
            <span className="mt-0.5 block text-[9px] text-snow/65">CSV · stays local</span>
          </span>
        </Link>
        <div className="mt-3 flex items-center gap-2 px-2 pb-1">
          <span className="grid h-7 w-7 place-items-center rounded-full bg-snow/10 text-[10px] font-semibold text-snow">
            {profile.name.slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[11px] font-medium text-snow/80">{profile.name}</div>
            <div className="flex items-center gap-1 text-[9px] text-snow/60">
              <Lock className="h-2.5 w-2.5" /> Local-only profile
            </div>
          </div>
          {demoMode && <span className="rounded bg-rust-500/15 px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-wider text-rust-400">Demo</span>}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-paper">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-ink-900 focus:px-4 focus:py-2 focus:text-sm focus:text-paper-soft">
        Skip to content
      </a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[262px] lg:block">{renderSidebar()}</aside>

      <Dialog.Root open={menuOpen} onOpenChange={setMenuOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-ink-950/60 backdrop-blur-sm lg:hidden" />
          <Dialog.Content className="fixed inset-y-0 left-0 z-50 w-[86vw] max-w-[320px] focus:outline-none lg:hidden">
            <Dialog.Title className="sr-only">Menu</Dialog.Title>
            {renderSidebar(() => setMenuOpen(false))}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <div className="lg:pl-[262px]">
        <header className="sticky top-0 z-20 border-b border-paper-line/80 bg-paper/85 backdrop-blur-xl">
          <div className="flex h-[76px] items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="grid h-9 w-9 place-items-center rounded-lg border border-paper-line bg-paper-card text-ink-700 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h1 className="truncate font-display text-[19px] font-semibold tracking-[-0.025em] text-ink-900">{meta.title}</h1>
                {demoMode && <Badge tone="rust" className="hidden sm:inline-flex">Synthetic demo</Badge>}
              </div>
              <p className="hidden truncate text-[11px] text-ink-500 sm:block">{meta.sub}</p>
            </div>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event('viraam:palette'))}
              className="hidden h-9 items-center gap-2 rounded-full border border-paper-line bg-paper-card px-3 text-[11px] text-ink-500 transition hover:text-ink-900 md:flex"
              aria-label="Open command palette"
            >
              <Search className="h-3.5 w-3.5" /> Search <span className="kbd">Ctrl K</span>
            </button>
            <div className="hidden rounded-full border border-paper-line bg-paper-card p-0.5 sm:flex" role="group" aria-label="Interface mode">
              {(['simple', 'advanced'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  aria-pressed={mode === m}
                  className={cn('rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize transition', mode === m ? 'bg-ink-900 text-paper' : 'text-ink-500 hover:text-ink-900')}
                >
                  {m}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setTheme(theme === 'night' ? 'paper' : 'night')}
              className="grid h-9 w-9 place-items-center rounded-full border border-paper-line bg-paper-card text-ink-600 transition hover:text-ink-900"
              aria-label={theme === 'night' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={`On-device · ${dateWithYear(new Date().toISOString())}`}
            >
              {theme === 'night' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <StartPauseButton className="hidden !rounded-full md:inline-flex" label="Pause" reason="Manual pause" />
            <Link to="/app/risk-check" className="btn-rust !px-4 !py-2 text-xs">
              <ShieldCheck className="h-4 w-4" />
              <span className="hidden sm:inline">Check a trade</span>
              <span className="sm:hidden">Check</span>
            </Link>
          </div>
          {demoMode && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rust-200/50 bg-rust-50/70 px-4 py-2 text-[11px] text-rust-700 sm:px-6 lg:px-8">
              <span className="flex items-center gap-1.5">
                <Database className="h-3 w-3" />
                You are exploring a synthetic 90-day journal. No real trader data is shown.
              </span>
              <Link to="/app/import" className="font-semibold underline decoration-rust-300 underline-offset-2 hover:text-rust-600">
                Use my own data →
              </Link>
            </div>
          )}
          <PauseBanner />
        </header>

        <main id="main" className="mx-auto w-full max-w-[1320px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <Suspense
            fallback={
              <div className="space-y-4" aria-busy="true" aria-label="Loading">
                <div className="h-8 w-64 animate-pulseSoft rounded-lg bg-paper-deep" />
                <div className="grid gap-4 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-28 animate-pulseSoft rounded-2xl bg-paper-deep/70" />)}</div>
                <div className="h-72 animate-pulseSoft rounded-2xl bg-paper-deep/60" />
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>
        <footer className="mx-auto flex w-full max-w-[1320px] flex-wrap items-center justify-between gap-2 border-t border-paper-line px-4 py-6 text-[10px] text-ink-500 sm:px-6 lg:px-8">
          <span>Viraam is a decision-support prototype. It does not execute trades, hold funds, or provide investment advice.</span>
          <span className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <Lock className="h-3 w-3" /> No data leaves this browser
            </span>
            <span>v1.0 · 2026</span>
          </span>
        </footer>
      </div>
      <Onboarding />
      <CommandPalette routes={routes} />
    </div>
  );
}

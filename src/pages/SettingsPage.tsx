import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  Database,
  Download,
  FileJson,
  Info,
  Lock,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  UserRound,
} from 'lucide-react';
import { DEFAULT_RULES, type Profile, type Rules } from '../lib/types';
import { toCsv } from '../lib/import';
import { money, num, pct } from '../lib/format';
import { cn } from '../lib/cn';
import { useAnalytics } from '../hooks/useAnalytics';
import { useStore } from '../store/useStore';
import { Badge, Card, Field, Modal } from '../components/ui';

function download(name: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export default function SettingsPage() {
  const { analytics } = useAnalytics();
  const profile = useStore((s) => s.profile);
  const rules = useStore((s) => s.rules);
  const trades = useStore((s) => s.trades);
  const demoMode = useStore((s) => s.demoMode);
  const reviews = useStore((s) => s.reviews);
  const reducedMotion = useStore((s) => s.reducedMotion);
  const setProfile = useStore((s) => s.setProfile);
  const setRules = useStore((s) => s.setRules);
  const setReducedMotion = useStore((s) => s.setReducedMotion);
  const loadDemo = useStore((s) => s.loadDemo);
  const clearTrades = useStore((s) => s.clearTrades);
  const resetAll = useStore((s) => s.resetAll);
  const importTrades = useStore((s) => s.importTrades);

  const [draftProfile, setDraftProfile] = useState<Profile>(profile);
  const [draftRules, setDraftRules] = useState<Rules>(rules);
  const [saved, setSaved] = useState<'profile' | 'rules' | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [restoreError, setRestoreError] = useState('');

  const riskRupees = (draftRules.capital * draftRules.riskPerTradePct) / 100;
  const dailyStop = (draftRules.capital * draftRules.dailyLossLimitPct) / 100;
  const storageBytes = useMemo(() => {
    try {
      return new Blob([JSON.stringify({ trades, reviews, profile, rules })]).size;
    } catch {
      return 0;
    }
  }, [trades, reviews, profile, rules]);

  const updateRule = (patch: Partial<Rules>) => {
    setDraftRules((r) => ({ ...r, ...patch }));
    setSaved(null);
  };

  const saveProfile = () => {
    setProfile({ ...draftProfile, name: draftProfile.name.trim() || 'Trader' });
    setSaved('profile');
  };

  const saveRules = () => {
    setRules({
      ...draftRules,
      capital: Math.max(10000, draftRules.capital || DEFAULT_RULES.capital),
      riskPerTradePct: Math.min(10, Math.max(0.1, draftRules.riskPerTradePct || 1)),
      dailyLossLimitPct: Math.min(20, Math.max(0.5, draftRules.dailyLossLimitPct || 2)),
      maxTradesPerDay: Math.max(1, Math.min(20, Math.round(draftRules.maxTradesPerDay || 3))),
      maxConsecutiveLosses: Math.max(1, Math.min(10, Math.round(draftRules.maxConsecutiveLosses || 2))),
      minRR: Math.max(0.5, Math.min(5, draftRules.minRR || 1.5)),
    });
    setDraftRules(useStore.getState().rules);
    setSaved('rules');
  };

  const exportJson = () =>
    download(
      `viraam-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify({ app: 'Viraam', version: 1, exportedAt: new Date().toISOString(), profile, rules, reviews, trades }, null, 2),
      'application/json',
    );

  const restore = async (file: File) => {
    setRestoreError('');
    try {
      const parsed = JSON.parse(await file.text()) as { trades?: unknown[]; profile?: Profile; rules?: Rules; reviews?: unknown };
      if (!parsed || !Array.isArray(parsed.trades)) throw new Error('No trades array found in this file.');
      const valid = parsed.trades.filter((t): t is Record<string, unknown> => Boolean(t) && typeof t === 'object' && typeof (t as { id?: unknown }).id === 'string' && typeof (t as { date?: unknown }).date === 'string');
      if (valid.length === 0) throw new Error('No valid Viraam trades found.');
      importTrades(valid as never[]);
      if (parsed.profile) setProfile(parsed.profile);
      if (parsed.rules) setRules(parsed.rules);
      setSaved('profile');
    } catch (e) {
      setRestoreError(e instanceof Error ? e.message : 'Could not read this backup.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="label">Your workspace</div>
          <h2 className="mt-2 font-display text-2xl font-semibold tracking-[-0.035em] sm:text-[28px]">Settings, guardrails and privacy.</h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-ink-500">
            Rules are yours. Changing them re-annotates every historical trade immediately, which is why the same journal can show a different score after a rule change.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {demoMode && <Badge tone="rust">Synthetic demo active</Badge>}
          <Badge tone="teal"><Lock className="h-3 w-3" /> Local only</Badge>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="space-y-4">
          <Card className="p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <UserRound className="h-4 w-4 text-rust-600" />
              <div>
                <div className="label">Profile</div>
                <h3 className="font-display text-lg font-semibold tracking-[-0.02em]">How the workspace addresses you</h3>
              </div>
            </div>
            <div className="mt-4 space-y-3">
              <Field label="Display name">
                <input className="input" value={draftProfile.name} onChange={(e) => { setDraftProfile((p) => ({ ...p, name: e.target.value })); setSaved(null); }} />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Experience">
                  <select className="select" value={draftProfile.experience} onChange={(e) => { setDraftProfile((p) => ({ ...p, experience: e.target.value as Profile['experience'] })); setSaved(null); }}>
                    <option>New</option>
                    <option>1–3 years</option>
                    <option>3+ years</option>
                  </select>
                </Field>
                <Field label="Primary market">
                  <select className="select" value={draftProfile.market} onChange={(e) => { setDraftProfile((p) => ({ ...p, market: e.target.value as Profile['market'] })); setSaved(null); }}>
                    <option>F&amp;O</option>
                    <option>Equity intraday</option>
                    <option>Mix</option>
                  </select>
                </Field>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between">
              <span className="text-[9px] text-ink-500">No email, phone or PAN is requested.</span>
              <button type="button" className="btn-primary !py-2 text-xs" onClick={saveProfile}>
                {saved === 'profile' ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
                {saved === 'profile' ? 'Saved' : 'Save profile'}
              </button>
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-rust-600" />
              <div>
                <div className="label">Guardrails</div>
                <h3 className="font-display text-lg font-semibold tracking-[-0.02em]">The rules Viraam checks</h3>
              </div>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label="Trading capital" hint="₹">
                <input className="input mono" type="number" min={10000} step={10000} value={draftRules.capital} onChange={(e) => updateRule({ capital: Number(e.target.value) })} />
              </Field>
              <Field label="Risk per trade" hint="% of capital">
                <input className="input mono" type="number" min={0.1} max={10} step={0.1} value={draftRules.riskPerTradePct} onChange={(e) => updateRule({ riskPerTradePct: Number(e.target.value) })} />
              </Field>
              <Field label="Daily loss limit" hint="% of capital">
                <input className="input mono" type="number" min={0.5} max={20} step={0.5} value={draftRules.dailyLossLimitPct} onChange={(e) => updateRule({ dailyLossLimitPct: Number(e.target.value) })} />
              </Field>
              <Field label="Max trades / day">
                <input className="input mono" type="number" min={1} max={20} value={draftRules.maxTradesPerDay} onChange={(e) => updateRule({ maxTradesPerDay: Number(e.target.value) })} />
              </Field>
              <Field label="Minimum planned R:R" hint="e.g. 1.5">
                <input className="input mono" type="number" min={0.5} max={5} step={0.1} value={draftRules.minRR} onChange={(e) => updateRule({ minRR: Number(e.target.value) })} />
              </Field>
              <Field label="Cooling-off after losses" hint="consecutive">
                <input className="input mono" type="number" min={1} max={10} value={draftRules.maxConsecutiveLosses} onChange={(e) => updateRule({ maxConsecutiveLosses: Number(e.target.value) })} />
              </Field>
              <Field label="Trading window start" hint="IST">
                <input className="input mono" type="time" value={draftRules.windowStart} onChange={(e) => updateRule({ windowStart: e.target.value })} />
              </Field>
              <Field label="Trading window end" hint="IST">
                <input className="input mono" type="time" value={draftRules.windowEnd} onChange={(e) => updateRule({ windowEnd: e.target.value })} />
              </Field>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-paper-soft p-3">
              <div>
                <div className="text-[9px] uppercase tracking-[0.08em] text-ink-500">Rupee risk / trade</div>
                <div className="mono mt-1 text-xs font-semibold text-ink-900">{money(riskRupees)}</div>
              </div>
              <div>
                <div className="text-[9px] uppercase tracking-[0.08em] text-ink-500">Daily stop</div>
                <div className="mono mt-1 text-xs font-semibold text-ink-900">{money(dailyStop)}</div>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <button type="button" className="btn-quiet !py-2 text-[10px]" onClick={() => { setDraftRules(DEFAULT_RULES); setSaved(null); }}>
                <RotateCcw className="h-3 w-3" /> Defaults
              </button>
              <button type="button" className="btn-primary !py-2 text-xs" onClick={saveRules}>
                {saved === 'rules' ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
                {saved === 'rules' ? 'Rules applied' : 'Apply rules'}
              </button>
            </div>
            <p className="mt-3 text-[9px] leading-4 text-ink-500">
              Viraam does not place, block or modify orders. These limits are a pre-trade check and a journal annotation, not broker-level controls.
            </p>
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-rust-600" />
              <div>
                <div className="label">Data &amp; privacy</div>
                <h3 className="font-display text-lg font-semibold tracking-[-0.02em]">What is stored, and where</h3>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {[
                { l: 'Trades', v: num(trades.length) },
                { l: 'Reviews', v: num(Object.keys(reviews).length) },
                { l: 'Saved data', v: `${Math.max(1, Math.round(storageBytes / 1024))} KB` },
                { l: 'Net P&L', v: money(analytics.summary.net) },
                { l: 'Clean rate', v: pct(analytics.summary.compliantRate) },
                { l: 'Score', v: `${analytics.summary.disciplineScore}/100` },
              ].map((x) => (
                <div key={x.l} className="rounded-lg bg-paper-soft p-2.5">
                  <div className="text-[8px] uppercase tracking-[0.08em] text-ink-500">{x.l}</div>
                  <div className="mono mt-1 text-[11px] font-semibold text-ink-900">{x.v}</div>
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-paper-line bg-paper-soft/60 p-3 text-[10px] leading-5 text-ink-500">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-400" />
              <span>
                Stored under <span className="mono rounded bg-paper-deep px-1 py-0.5 text-ink-700">viraam-store-v1</span> in this browser’s localStorage. Clearing site data deletes it. There is no server backup and no password recovery.
              </span>
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <button type="button" className="btn-ghost !py-2 text-[11px]" onClick={exportJson}>
                <FileJson className="h-3.5 w-3.5" /> Export backup
              </button>
              <button type="button" className="btn-ghost !py-2 text-[11px]" onClick={() => download(`viraam-journal-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(trades), 'text/csv;charset=utf-8;')} disabled={trades.length === 0}>
                <Download className="h-3.5 w-3.5" /> Export CSV
              </button>
              <Link to="/app/import" className="btn-ghost !py-2 text-[11px]"><Upload className="h-3.5 w-3.5" /> Import trades</Link>
              <button type="button" className="btn-ghost !py-2 text-[11px]" onClick={loadDemo}>
                <Database className="h-3.5 w-3.5" /> Load demo data
              </button>
            </div>
            <div className="mt-3">
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-paper-line p-3">
                <span>
                  <span className="block text-[11px] font-medium text-ink-800">Restore a Viraam JSON backup</span>
                  <span className="mt-0.5 block text-[9px] text-ink-500">Trades are appended; rules and profile are replaced.</span>
                </span>
                <span className="btn-ghost !px-3 !py-1.5 text-[10px]">Choose file</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void restore(file);
                    e.target.value = '';
                  }}
                />
              </label>
              {restoreError && <p className="mt-2 text-[10px] text-loss">{restoreError}</p>}
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-rust-600" />
              <h3 className="font-display text-lg font-semibold tracking-[-0.02em]">Accessibility &amp; motion</h3>
            </div>
            <label className="mt-4 flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-paper-line p-3">
              <span>
                <span className="block text-[11px] font-medium text-ink-800">Reduce motion</span>
                <span className="mt-0.5 block text-[9px] leading-4 text-ink-500">Disables the 3D landing object and CSS animation. The browser-level setting is always respected.</span>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={reducedMotion}
                aria-label="Reduce motion"
                onClick={() => setReducedMotion(!reducedMotion)}
                className={cn('relative h-6 w-11 shrink-0 rounded-full transition', reducedMotion ? 'bg-teal-500' : 'bg-paper-deep')}
              >
                <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-all', reducedMotion ? 'left-[22px]' : 'left-0.5')} />
              </button>
            </label>
            <p className="mt-3 text-[9px] leading-4 text-ink-500">
              All interactive controls are keyboard reachable. Charts also carry text summaries nearby; colour is not the only signal.
            </p>
          </Card>

          <Card className="border-loss/15 p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-loss" />
              <h3 className="font-display text-lg font-semibold tracking-[-0.02em]">Danger zone</h3>
            </div>
            <div className="mt-3 space-y-2">
              <button type="button" className="btn-ghost w-full !justify-between !py-2.5 text-[11px] text-loss hover:border-loss/40 hover:bg-loss-soft" onClick={() => setClearOpen(true)} disabled={trades.length === 0}>
                <span>Delete every trade</span><Trash2 className="h-3.5 w-3.5" />
              </button>
              <button type="button" className="btn-ghost w-full !justify-between !py-2.5 text-[11px] text-loss hover:border-loss/40 hover:bg-loss-soft" onClick={() => setResetOpen(true)}>
                <span>Reset profile, rules, reviews and trades</span><RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="mt-3 text-[9px] leading-4 text-ink-500">Export a JSON backup first. There is no cloud copy to restore.</p>
          </Card>
        </div>
      </div>

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-500">
              <Lock className="h-3.5 w-3.5 text-teal-600" /> Regulatory boundary
            </div>
            <h3 className="mt-2 font-display text-lg font-semibold tracking-[-0.02em]">Not an adviser, broker or exchange.</h3>
            <p className="mt-2 text-[11px] leading-6 text-ink-500">
              Viraam provides self-directed analysis of a trader’s own records. It does not recommend securities, forecast prices, execute orders, hold client funds or distribute research. The prototype is not SEBI-registered in any capacity. A production launch would need legal review of the investment-adviser boundary, a privacy notice, a security review, trademark clearance and a clear data-retention policy.
            </p>
          </div>
          <Link to="/app/methodology" className="btn-ghost !py-2 text-xs">Read the methodology</Link>
        </div>
      </Card>

      <Modal open={clearOpen} onOpenChange={setClearOpen} title="Delete every trade?" description="Profile, rules and saved reviews stay. Analytics return to empty.">
        <p className="text-sm leading-6 text-ink-500">Export a backup first. This cannot be undone.</p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={() => setClearOpen(false)}>Cancel</button>
          <button type="button" className="btn bg-loss text-paper hover:bg-loss/90" onClick={() => { clearTrades(); setClearOpen(false); }}>
            <Trash2 className="h-4 w-4" /> Delete trades
          </button>
        </div>
      </Modal>

      <Modal open={resetOpen} onOpenChange={setResetOpen} title="Reset the whole workspace?" description="This clears trades, profile, rules and saved reviews from this browser.">
        <p className="text-sm leading-6 text-ink-500">You will return to onboarding. There is no remote copy and no undo.</p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={() => setResetOpen(false)}>Cancel</button>
          <button type="button" className="btn bg-loss text-paper hover:bg-loss/90" onClick={() => { resetAll(); setResetOpen(false); }}>
            <RotateCcw className="h-4 w-4" /> Reset everything
          </button>
        </div>
      </Modal>
    </div>
  );
}

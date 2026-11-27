import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarCheck,
  Check,
  CheckCircle2,
  CircleAlert,
  ClipboardCheck,
  History,
  NotebookPen,
  ShieldCheck,
  Target,
} from 'lucide-react';
import { computeAnalytics, weekStats, weeklyGroups } from '../lib/analytics';
import { dateShort, money, pct, signedMoney, weekRangeLabel } from '../lib/format';
import { cn } from '../lib/cn';
import { useAnalytics } from '../hooks/useAnalytics';
import { useStore } from '../store/useStore';
import { Badge, Card, EmptyState, Field } from '../components/ui';
import { WeekBars } from '../components/charts';

const CHECKLIST = [
  'Read every trade in the week, including the winners.',
  'Checked which rule breaches cost money — and which did not.',
  'Separated bad process from bad outcome.',
  'Chose one rule to test for the next four weeks.',
];

export default function WeeklyReview() {
  const { analytics } = useAnalytics();
  const reviews = useStore((s) => s.reviews);
  const saveReview = useStore((s) => s.saveReview);
  const [saved, setSaved] = useState(false);

  const groups = useMemo(() => weeklyGroups(analytics.all), [analytics.all]);
  const weekKeys = useMemo(() => [...groups.keys()], [groups]);
  const [selected, setSelected] = useState(weekKeys[0] ?? '');

  useEffect(() => {
    if (weekKeys.length > 0 && !weekKeys.includes(selected)) setSelected(weekKeys[0]);
  }, [weekKeys, selected]);

  const weekTrades = groups.get(selected) ?? [];
  const weekView = useMemo(() => computeAnalytics(weekTrades, weekTrades), [weekTrades]);
  const ws = weekStats(weekTrades);
  const existing = reviews[selected];
  const [done, setDone] = useState<string[]>(existing?.completed ?? []);
  const [focus, setFocus] = useState(existing?.focus ?? '');
  const [note, setNote] = useState(existing?.note ?? '');

  useEffect(() => {
    const record = reviews[selected];
    setDone(record?.completed ?? []);
    setFocus(record?.focus ?? '');
    setNote(record?.note ?? '');
  }, [selected, reviews]);

  useEffect(() => {
    setSaved(false);
  }, [selected]);

  if (analytics.all.length === 0 || weekKeys.length === 0) {
    return (
      <EmptyState
        icon={CalendarCheck}
        title="No week to review yet"
        body="A weekly review needs a journal. Import trades or open the 90-day demo, then come back on Friday."
        action={<Link to="/app/import" className="btn-rust">Bring trades</Link>}
      />
    );
  }

  const sortedAsc = [...weekKeys].sort();
  const lastEight = sortedAsc.slice(-8).map((key) => {
    const trades = groups.get(key) ?? [];
    return { label: dateShort(key), net: trades.reduce((s, t) => s + t.net, 0), key };
  });

  const topCostRule = [...weekView.rules].filter((r) => r.delta < 0).sort((a, b) => a.delta * a.count - b.delta * b.count)[0];
  const topPattern = weekView.patterns.filter((p) => p.tone === 'cost')[0];
  const focusOptions = [
    'No change — protect the sample for four weeks',
    topCostRule ? `Remove: ${topCostRule.label.toLowerCase()}` : '',
    'Add a 30-minute cooling-off after any loss',
    'Hard-stop at the planned number of daily entries',
    'Halve size on expiry day',
    'Record every trade before the next entry',
  ].filter(Boolean);
  const completion = (done.length / CHECKLIST.length) * 100;
  const canSave = done.length === CHECKLIST.length && focus.trim().length > 0;

  const toggle = (item: string) =>
    setDone((d) => (d.includes(item) ? d.filter((x) => x !== item) : [...d, item]));

  const save = () => {
    if (!canSave) return;
    saveReview(selected, {
      completed: done,
      focus,
      note: note.trim(),
      closedAt: new Date().toISOString(),
    });
    setSaved(true);
  };

  const history = [...weekKeys]
    .filter((k) => reviews[k])
    .slice(0, 6);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="label">Close the loop</div>
          <h2 className="mt-2 font-display text-2xl font-semibold tracking-[-0.035em] sm:text-[28px]">One week. One lesson. One change.</h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-ink-500">
            The review is deliberately short. Read the evidence, price the broken rules, then change one thing for four weeks — not five things for one.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Field label="Week">
            <select className="select !py-2 text-xs" value={selected} onChange={(e) => setSelected(e.target.value)}>
              {weekKeys.map((k) => (
                <option key={k} value={k}>{weekRangeLabel(k)}</option>
              ))}
            </select>
          </Field>
          <Badge tone={existing ? 'teal' : 'neutral'}>{existing ? 'saved' : 'in progress'}</Badge>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="grid gap-0 md:grid-cols-[1fr_auto]">
          <div className="p-5 sm:p-6">
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-500">{weekRangeLabel(selected)}</div>
            <div className="mt-2 flex flex-wrap items-end gap-3">
              <span className={cn('mono text-3xl font-semibold tracking-[-0.03em]', ws.net >= 0 ? 'text-gain' : 'text-loss')}>{money(ws.net)}</span>
              <span className="pb-1 text-[11px] text-ink-500">after {money(ws.costs)} costs</span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { l: 'Trades', v: `${ws.trades}` },
                { l: 'Win rate', v: pct(ws.winRate) },
                { l: 'Clean rate', v: pct(ws.cleanRate) },
                { l: 'Active days', v: `${ws.days}` },
              ].map((x) => (
                <div key={x.l} className="rounded-lg bg-paper-soft p-3">
                  <div className="text-[9px] uppercase tracking-[0.08em] text-ink-500">{x.l}</div>
                  <div className="mono mt-1 text-xs font-semibold text-ink-900">{x.v}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="flex flex-col justify-center gap-2 border-t border-paper-line bg-paper-soft/60 p-5 md:w-[245px] md:border-l md:border-t-0">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-500">Review completion</span>
              <span className="mono text-[10px] font-semibold text-ink-800">{done.length}/4</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-paper-deep">
              <div className="h-full rounded-full bg-teal-500 transition-all" style={{ width: `${completion}%` }} />
            </div>
            <p className="mt-1 text-[10px] leading-5 text-ink-500">
              {canSave ? 'Ready to save. The plan will appear in Review history.' : 'Complete the four checks and choose one focus.'}
            </p>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="label">The evidence</div>
              <h3 className="mt-1 font-display text-lg font-semibold tracking-[-0.02em]">What the week actually looked like</h3>
            </div>
            <Link to="/app/behaviour" className="text-[10px] font-semibold text-rust-700 hover:text-rust-800">Full behaviour →</Link>
          </div>

          <div className="mt-4 space-y-3">
            <div className={cn('rounded-xl border p-4', ws.breaches ? 'border-rust-200 bg-rust-50/50' : 'border-teal-200 bg-teal-50/50')}>
              <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.09em] text-ink-500">
                {ws.breaches ? <CircleAlert className="h-3.5 w-3.5 text-rust-600" /> : <ShieldCheck className="h-3.5 w-3.5 text-teal-600" />}
                Rule breaches
              </div>
              <p className="mt-1.5 text-xs leading-5 text-ink-700">
                {ws.breaches
                  ? (() => {
                      const cleanCount = Math.max(1, ws.trades - ws.breaches);
                      const breachAvg = weekView.breachPnl / Math.max(1, ws.breaches);
                      const cleanAvg = weekView.compliantPnl / cleanCount;
                      return `${ws.breaches} of ${ws.trades} trades broke at least one rule. Those trades averaged ${money(breachAvg)} each; clean trades averaged ${money(cleanAvg)}. ${breachAvg >= cleanAvg ? 'The breaches did not cost money this week. One week is noise — do not conclude the rules are optional.' : 'The clean trades carried the week. That is a sample to protect.'}`;
                    })()
                  : 'No trade in this week broke a stored rule. That is the sample to protect — not a reason to add a new rule.'}
              </p>
            </div>

            {topCostRule && (
              <div className="rounded-xl border border-paper-line p-4">
                <div className="text-[10px] font-semibold uppercase tracking-[0.09em] text-ink-500">Most expensive rule</div>
                <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold text-ink-900">{topCostRule.label}</span>
                  <span className="mono text-xs font-semibold text-loss">{signedMoney(topCostRule.delta)} gap / breached trade</span>
                </div>
                <p className="mt-1 text-[10px] leading-5 text-ink-500">
                  {topCostRule.count} occurrence{topCostRule.count > 1 ? 's' : ''} this week · {money(topCostRule.pnl)} net · clean trades averaged {money(topCostRule.compliantAvg)}.
                  {topCostRule.count < 3 && ' Too few occurrences to treat this as a signal.'}
                </p>
              </div>
            )}

            {topPattern && (
              <div className="rounded-xl border border-paper-line p-4">
                <div className="text-[10px] font-semibold uppercase tracking-[0.09em] text-ink-500">Behaviour signal</div>
                <div className="mt-1 text-sm font-semibold text-ink-900">{topPattern.title}</div>
                <p className="mt-1 text-[10px] leading-5 text-ink-500">{topPattern.explain}</p>
                <p className="mt-1 text-[10px] leading-5 text-ink-500">{topPattern.caveat}</p>
              </div>
            )}

            <div className="rounded-xl border border-paper-line p-4">
              <div className="text-[10px] font-semibold uppercase tracking-[0.09em] text-ink-500">Every trade in the week</div>
              <div className="mt-2 max-h-[220px] space-y-1.5 overflow-y-auto pr-1 scroll-thin">
                {[...weekTrades].reverse().map((t) => (
                  <div key={t.id} className="flex items-center justify-between gap-3 border-b border-paper-line/60 py-1.5 last:border-0">
                    <div className="min-w-0">
                      <div className="truncate text-[10px] font-medium text-ink-800">{t.symbol}</div>
                      <div className="text-[9px] text-ink-500">{dateShort(t.date)} · {t.emotion} · {t.setup}</div>
                    </div>
                    <div className="text-right">
                      <div className={cn('mono text-[10px] font-semibold', t.net >= 0 ? 'text-gain' : 'text-loss')}>{money(t.net)}</div>
                      <div className={cn('text-[8px]', t.breaches.length ? 'text-rust-600' : 'text-teal-600')}>{t.breaches.length ? `${t.breaches.length} break${t.breaches.length > 1 ? 's' : ''}` : 'clean'}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-rust-600" />
              <div>
                <div className="label">The ritual</div>
                <h3 className="font-display text-lg font-semibold tracking-[-0.02em]">Four checks, then one focus</h3>
              </div>
            </div>
            <div className="mt-4 space-y-2">
              {CHECKLIST.map((item) => {
                const checked = done.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggle(item)}
                    className={cn(
                      'flex w-full items-start gap-2.5 rounded-xl border p-3 text-left transition',
                      checked ? 'border-teal-200 bg-teal-50/60' : 'border-paper-line bg-paper-card hover:border-ink-200',
                    )}
                  >
                    <span className={cn('mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded border', checked ? 'border-teal-500 bg-teal-500 text-on-accent' : 'border-paper-line bg-paper-soft')}>
                      {checked && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                    </span>
                    <span className={cn('text-[11px] leading-5', checked ? 'text-ink-700' : 'text-ink-600')}>{item}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-5">
              <Field label="One focus for next week" hint="required">
                <select className="select" value={focus} onChange={(e) => setFocus(e.target.value)}>
                  <option value="">Choose one change…</option>
                  {focusOptions.map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="mt-3">
              <Field label="What I learned" hint="optional, kept local">
                <textarea
                  className="input min-h-[86px] resize-y"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="The honest sentence you would tell another trader."
                />
              </Field>
            </div>
            <div className="mt-4 flex items-center justify-between gap-3">
              <span className="flex items-center gap-1.5 text-[9px] text-ink-500">
                <NotebookPen className="h-3 w-3" /> Saves only in this browser
              </span>
              <button type="button" className="btn-rust !py-2 text-xs" onClick={save} disabled={!canSave}>
                <CheckCircle2 className="h-3.5 w-3.5" /> Save review
              </button>
            </div>
            {saved && (
              <div className="mt-3 flex items-center gap-2 rounded-lg bg-teal-50 px-3 py-2 text-[10px] text-teal-800">
                <Check className="h-3 w-3" /> Saved. The next review starts with this focus in the history.
              </div>
            )}
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="label">Rhythm</div>
                <h3 className="mt-1 font-display text-lg font-semibold tracking-[-0.02em]">Eight weeks at a glance</h3>
              </div>
              <Target className="h-4 w-4 text-rust-600" />
            </div>
            <div className="mt-4">
              <WeekBars data={lastEight.map((w) => ({ label: w.label, net: w.net }))} />
            </div>
            <p className="mt-3 text-[10px] leading-5 text-ink-500">Weeks are Monday–Sunday in your local timezone. Short weeks are visible, not normalised away.</p>
          </Card>
        </div>
      </div>

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-rust-600" />
            <div>
              <div className="label">History</div>
              <h3 className="font-display text-lg font-semibold tracking-[-0.02em]">Your saved reviews</h3>
            </div>
          </div>
          <span className="text-[10px] text-ink-500">{Object.keys(reviews).length} saved locally</span>
        </div>
        {history.length === 0 ? (
          <p className="mt-4 rounded-xl bg-paper-soft p-4 text-[11px] text-ink-500">
            Nothing saved yet. Complete the four checks above; the review will appear here with its closing date.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[580px]">
              <thead>
                <tr className="border-b border-paper-line text-left text-[9px] uppercase tracking-[0.1em] text-ink-500">
                  <th className="py-2.5 pr-3 font-semibold">Week</th>
                  <th className="py-2.5 pr-3 font-semibold">Focus</th>
                  <th className="hidden py-2.5 pr-3 font-semibold sm:table-cell">Note</th>
                  <th className="py-2.5 text-right font-semibold">Closed</th>
                </tr>
              </thead>
              <tbody>
                {history.map((k) => {
                  const r = reviews[k];
                  return (
                    <tr key={k} className="border-b border-paper-line/60 last:border-0">
                      <td className="py-3 pr-3 text-[10px] font-medium text-ink-800">{weekRangeLabel(k)}</td>
                      <td className="py-3 pr-3 text-[10px] text-ink-600">{r.focus}</td>
                      <td className="hidden max-w-[260px] truncate py-3 pr-3 text-[10px] text-ink-500 sm:table-cell">{r.note || '—'}</td>
                      <td className="py-3 text-right text-[10px] text-ink-500">{dateShort(r.closedAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-paper-line bg-paper-soft px-5 py-4">
        <div className="flex items-center gap-2 text-xs text-ink-600">
          <CalendarCheck className="h-4 w-4 text-teal-600" />
          The review is done when one rule changes — not when the dashboard is tidy.
        </div>
        <Link to="/app/dashboard" className="btn-ghost !py-2 text-xs">Back to dashboard <ArrowRight className="h-3.5 w-3.5" /></Link>
      </div>
    </div>
  );
}

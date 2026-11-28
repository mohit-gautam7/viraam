import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FilterX,
  NotebookPen,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { annotateTrades } from '../lib/rules';
import { computeAnalytics, lastNDays } from '../lib/analytics';
import { toCsv } from '../lib/import';
import type { Emotion, RuleId, Segment, Setup, Trade } from '../lib/types';
import { EMOTIONS, SEGMENTS, SETUPS, TRADE_RULE_LABELS } from '../lib/types';
import { dateWithYear, money, pct, rMultiple, timeShort } from '../lib/format';
import { cn } from '../lib/cn';
import { makeId, useStore } from '../store/useStore';
import { Card, EmptyState, Field, KeyValue, Modal } from '../components/ui';
import { StrategyGroups, TagEditor } from '../components/StrategyGroups';

const optionalNumber = z.preprocess(
  (v) => (v === '' || v === undefined || v === null ? undefined : Number(v)),
  z.number().positive().optional(),
);

const formSchema = z.object({
  date: z.string().min(1, 'Date and time are required.'),
  symbol: z.string().min(1, 'Instrument is required.'),
  segment: z.string(),
  direction: z.enum(['Long', 'Short']),
  qty: z.coerce.number().positive('Quantity must be greater than zero.'),
  entry: z.coerce.number().positive('Entry must be greater than zero.'),
  exit: z.coerce.number().nonnegative('Exit cannot be negative.'),
  stop: optionalNumber,
  target: optionalNumber,
  costs: z.coerce.number().nonnegative('Costs cannot be negative.'),
  setup: z.string(),
  emotion: z.string(),
  durationMin: z.coerce.number().nonnegative(),
  stopMoved: z.boolean(),
  followedPlan: z.boolean(),
  notes: z.string(),
});

interface FormState {
  date: string;
  symbol: string;
  segment: string;
  direction: 'Long' | 'Short';
  qty: string;
  entry: string;
  exit: string;
  stop: string;
  target: string;
  costs: string;
  setup: string;
  emotion: string;
  durationMin: string;
  stopMoved: boolean;
  followedPlan: boolean;
  notes: string;
}

function defaultForm(): FormState {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  return {
    date: local,
    symbol: 'NIFTY 24800 CE',
    segment: 'Index Options',
    direction: 'Long',
    qty: '75',
    entry: '120',
    exit: '132',
    stop: '110',
    target: '150',
    costs: '380',
    setup: 'Opening range breakout',
    emotion: 'Calm',
    durationMin: '35',
    stopMoved: false,
    followedPlan: true,
    notes: '',
  };
}

function toForm(t: Trade): FormState {
  return {
    date: t.date,
    symbol: t.symbol,
    segment: t.segment,
    direction: t.direction,
    qty: String(t.qty),
    entry: String(t.entry),
    exit: String(t.exit),
    stop: t.stop == null ? '' : String(t.stop),
    target: t.target == null ? '' : String(t.target),
    costs: String(t.costs),
    setup: t.setup,
    emotion: t.emotion,
    durationMin: String(t.durationMin),
    stopMoved: t.stopMoved,
    followedPlan: t.followedPlan,
    notes: t.notes,
  };
}

type Sort = 'newest' | 'oldest' | 'net-high' | 'net-low';

export default function Journal() {
  const trades = useStore((s) => s.trades);
  const rules = useStore((s) => s.rules);
  const addTrade = useStore((s) => s.addTrade);
  const updateTrade = useStore((s) => s.updateTrade);
  const deleteTrade = useStore((s) => s.deleteTrade);
  const [searchParams, setSearchParams] = useSearchParams();
  const ruleFilter = searchParams.get('rule') as RuleId | null;
  const [query, setQuery] = useState('');
  const [setup, setSetup] = useState('all');
  const [emotion, setEmotion] = useState('all');
  const [period, setPeriod] = useState('all');
  const [breachOnly, setBreachOnly] = useState(false);
  const [sort, setSort] = useState<Sort>('newest');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(defaultForm);
  const [errors, setErrors] = useState<string[]>([]);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const annotated = useMemo(() => annotateTrades(trades, rules), [trades, rules]);
  const detail = annotated.find((t) => t.id === detailId) ?? null;
  const deleting = annotated.find((t) => t.id === deleteId) ?? null;

  useEffect(() => {
    setPage(1);
  }, [query, setup, emotion, period, breachOnly, sort, ruleFilter]);

  const filtered = useMemo(() => {
    let list = [...annotated];
    if (period !== 'all') list = lastNDays(list, Number(period));
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter((t) => `${t.symbol} ${t.setup} ${t.notes} ${t.emotion}`.toLowerCase().includes(q));
    }
    if (setup !== 'all') list = list.filter((t) => t.setup === setup);
    if (emotion !== 'all') list = list.filter((t) => t.emotion === emotion);
    if (breachOnly) list = list.filter((t) => t.breaches.length > 0);
    if (ruleFilter) list = list.filter((t) => t.breachIds.includes(ruleFilter));
    switch (sort) {
      case 'oldest':
        list.sort((a, b) => a.date.localeCompare(b.date));
        break;
      case 'net-high':
        list.sort((a, b) => b.net - a.net);
        break;
      case 'net-low':
        list.sort((a, b) => a.net - b.net);
        break;
      default:
        list.sort((a, b) => b.date.localeCompare(a.date));
    }
    return list;
  }, [annotated, period, query, setup, emotion, breachOnly, ruleFilter, sort]);

  const viewStats = useMemo(() => computeAnalytics(filtered, filtered).summary, [filtered]);
  const pageSize = 15;
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const openAdd = () => {
    setEditingId(null);
    setForm(defaultForm());
    setErrors([]);
    setFormOpen(true);
  };

  const openEdit = (t: Trade) => {
    setEditingId(t.id);
    setForm(toForm(t));
    setErrors([]);
    setDetailId(null);
    setFormOpen(true);
  };

  const save = () => {
    const parsed = formSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(parsed.error.issues.map((i) => i.message));
      return;
    }
    const r = parsed.data;
    const direction = r.direction;
    const grossPnl = Number(((r.exit - r.entry) * r.qty * (direction === 'Long' ? 1 : -1)).toFixed(2));
    const plannedRisk =
      r.stop && r.stop > 0
        ? Math.round(Math.abs(r.entry - r.stop) * r.qty)
        : Math.max(0, Math.round(Math.abs(grossPnl) / 1.5));
    const existing = editingId ? trades.find((t) => t.id === editingId) : null;
    const trade: Trade = {
      // Keep metadata the form does not edit (tags, strategy, import batch, executions, exit time).
      ...(existing ? { tags: existing.tags, strategyId: existing.strategyId, batchId: existing.batchId, executionIds: existing.executionIds, exitDate: existing.exitDate, chargesReported: existing.chargesReported } : {}),
      costsBasis: existing && existing.costs === r.costs ? existing.costsBasis : 'user',
      id: editingId ?? makeId(),
      date: r.date,
      symbol: r.symbol.trim(),
      segment: r.segment as Segment,
      direction,
      qty: r.qty,
      entry: r.entry,
      exit: r.exit,
      stop: r.stop ?? null,
      target: r.target ?? null,
      grossPnl,
      costs: r.costs,
      setup: r.setup as Setup,
      emotion: r.emotion as Emotion,
      plannedRisk,
      durationMin: r.durationMin,
      stopMoved: r.stopMoved,
      followedPlan: r.followedPlan,
      notes: r.notes,
      source: existing?.source ?? 'manual',
    };
    if (editingId) updateTrade(trade);
    else addTrade(trade);
    setFormOpen(false);
    setErrors([]);
  };

  const exportCsv = () => {
    const csv = toCsv(filtered);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `viraam-journal-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const update = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }));

  const previewGross = (() => {
    const qty = Number(form.qty);
    const entry = Number(form.entry);
    const exit = Number(form.exit);
    const costs = Number(form.costs);
    if (![qty, entry, exit, costs].every(Number.isFinite)) return null;
    const gross = (exit - entry) * qty * (form.direction === 'Long' ? 1 : -1);
    return { gross, net: gross - costs };
  })();

  if (trades.length === 0) {
    return (
      <div className="space-y-5">
        <EmptyState
          icon={NotebookPen}
          title="Your journal is empty"
          body="Add a trade manually or import a broker CSV. Viraam derives the rule checks, R-multiples and costs from what you record."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <button type="button" className="btn-rust" onClick={openAdd}><Plus className="h-4 w-4" /> Add first trade</button>
              <Link to="/app/import" className="btn-ghost">Import CSV</Link>
            </div>
          }
        />
        <TradeFormModal
          open={formOpen}
          onOpenChange={setFormOpen}
          form={form}
          update={update}
          errors={errors}
          save={save}
          editing={false}
          preview={previewGross}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="label">The record</div>
          <h2 className="mt-2 font-display text-2xl font-semibold tracking-[-0.035em] sm:text-[28px]">Every trade, including the ugly ones.</h2>
          <p className="mt-1.5 max-w-xl text-sm leading-6 text-ink-500">
            {viewStats.totalTrades} trades in view · {money(viewStats.net)} net after costs · {pct(viewStats.compliantRate)} clean.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-ghost !py-2 text-xs" onClick={exportCsv}><Download className="h-3.5 w-3.5" /> Export view</button>
          <button type="button" className="btn-primary !py-2 text-xs" onClick={openAdd}><Plus className="h-3.5 w-3.5" /> Add trade</button>
        </div>
      </div>

      {ruleFilter && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rust-200 bg-rust-50 px-4 py-3">
          <div className="text-xs text-rust-800">
            Filtered by rule: <strong>{TRADE_RULE_LABELS[ruleFilter]}</strong>
          </div>
          <button type="button" className="inline-flex items-center gap-1 text-[10px] font-semibold text-rust-700 hover:text-rust-900" onClick={() => setSearchParams({})}>
            <FilterX className="h-3 w-3" /> Clear rule filter
          </button>
        </div>
      )}

      <Card className="p-4">
        <div className="grid gap-2.5 md:grid-cols-[1.4fr_0.7fr_0.7fr_0.7fr_0.7fr]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-400" />
            <input className="input !pl-9" placeholder="Search instrument, note, setup…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search trades" />
          </div>
          <select className="select" value={setup} onChange={(e) => setSetup(e.target.value)} aria-label="Filter setup">
            <option value="all">All setups</option>
            {SETUPS.map((s) => <option key={s}>{s}</option>)}
          </select>
          <select className="select" value={emotion} onChange={(e) => setEmotion(e.target.value)} aria-label="Filter emotion">
            <option value="all">All emotions</option>
            {EMOTIONS.map((e) => <option key={e}>{e}</option>)}
          </select>
          <select className="select" value={period} onChange={(e) => setPeriod(e.target.value)} aria-label="Filter period">
            <option value="all">All time</option>
            <option value="30">Last 30 days</option>
            <option value="60">Last 60 days</option>
            <option value="90">Last 90 days</option>
          </select>
          <select className="select" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort trades">
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="net-high">Best P&amp;L</option>
            <option value="net-low">Worst P&amp;L</option>
          </select>
        </div>
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 text-[10px] text-ink-600">
            <input type="checkbox" className="h-3.5 w-3.5 rounded border-paper-line accent-rust-600" checked={breachOnly} onChange={(e) => setBreachOnly(e.target.checked)} />
            Show only rule-breaking trades
          </label>
          <button
            type="button"
            className="text-[10px] font-medium text-ink-500 hover:text-ink-900"
            onClick={() => {
              setQuery('');
              setSetup('all');
              setEmotion('all');
              setPeriod('all');
              setBreachOnly(false);
              setSort('newest');
              setSearchParams({});
            }}
          >
            Reset filters
          </button>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px]">
            <thead>
              <tr className="border-b border-paper-line bg-paper-soft/60 text-left text-[9px] uppercase tracking-[0.1em] text-ink-500">
                <th className="px-4 py-3 font-semibold">Date</th>
                <th className="px-3 py-3 font-semibold">Instrument</th>
                <th className="px-3 py-3 font-semibold">Setup / emotion</th>
                <th className="px-3 py-3 text-right font-semibold">Gross</th>
                <th className="px-3 py-3 text-right font-semibold">Costs</th>
                <th className="px-3 py-3 text-right font-semibold">Net</th>
                <th className="px-3 py-3 text-right font-semibold">R</th>
                <th className="px-3 py-3 font-semibold">Rules</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((t) => (
                <tr key={t.id} className="border-b border-paper-line/60 last:border-0 transition hover:bg-paper-soft/60">
                  <td className="whitespace-nowrap px-4 py-3">
                    <button type="button" className="text-left" onClick={() => setDetailId(t.id)}>
                      <div className="text-[11px] font-medium text-ink-800">{dateWithYear(t.date)}</div>
                      <div className="text-[9px] text-ink-500">{timeShort(t.date)}</div>
                    </button>
                  </td>
                  <td className="px-3 py-3">
                    <div className="text-[11px] font-semibold text-ink-900">{t.symbol}</div>
                    <div className="text-[9px] text-ink-500">{t.direction} · {t.qty} · {t.segment}</div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="text-[10px] text-ink-700">{t.setup}</div>
                    <div className={cn('mt-0.5 text-[9px]', t.emotion === 'Revenge' || t.emotion === 'FOMO' ? 'text-rust-700' : 'text-ink-500')}>{t.emotion}{t.stopMoved ? ' · stop moved' : ''}</div>
                  </td>
                  <td className={cn('mono px-3 py-3 text-right text-[11px]', t.grossPnl >= 0 ? 'text-gain' : 'text-loss')}>{money(t.grossPnl)}</td>
                  <td className="mono px-3 py-3 text-right text-[11px] text-ink-500">−{money(t.costs)}</td>
                  <td className={cn('mono px-3 py-3 text-right text-[11px] font-semibold', t.net >= 0 ? 'text-gain' : 'text-loss')}>{money(t.net)}</td>
                  <td className="mono px-3 py-3 text-right text-[10px] text-ink-500">{rMultiple(t.r)}</td>
                  <td className="px-3 py-3">
                    {t.breaches.length === 0 ? (
                      <span className="text-[9px] font-medium text-teal-700">clean</span>
                    ) : (
                      <span className="inline-flex rounded-full bg-rust-50 px-2 py-0.5 text-[9px] font-medium text-rust-700" title={t.breaches.map((b) => b.label).join(', ')}>
                        {t.breaches.length} break{t.breaches.length > 1 ? 's' : ''}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <button type="button" onClick={() => openEdit(t)} className="grid h-7 w-7 place-items-center rounded-md text-ink-500 hover:bg-paper-deep hover:text-ink-900" aria-label={`Edit ${t.symbol}`}>
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button type="button" onClick={() => setDeleteId(t.id)} className="grid h-7 w-7 place-items-center rounded-md text-ink-500 hover:bg-loss-soft hover:text-loss" aria-label={`Delete ${t.symbol}`}>
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {pageRows.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-sm text-ink-500">No trade matches these filters.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-paper-line px-4 py-3">
          <div className="text-[10px] text-ink-500">
            Showing {filtered.length === 0 ? 0 : (safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filtered.length)} of {filtered.length}
          </div>
          <div className="flex items-center gap-1.5">
            <button type="button" className="grid h-7 w-7 place-items-center rounded-md border border-paper-line text-ink-500 disabled:opacity-30" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={safePage <= 1} aria-label="Previous page">
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="mono px-2 text-[10px] text-ink-600">{safePage} / {pageCount}</span>
            <button type="button" className="grid h-7 w-7 place-items-center rounded-md border border-paper-line text-ink-500 disabled:opacity-30" onClick={() => setPage((p) => Math.min(pageCount, p + 1))} disabled={safePage >= pageCount} aria-label="Next page">
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </Card>

      <StrategyGroups />

      <TradeFormModal
        open={formOpen}
        onOpenChange={setFormOpen}
        form={form}
        update={update}
        errors={errors}
        save={save}
        editing={Boolean(editingId)}
        preview={previewGross}
      />

      <Modal open={Boolean(detail)} onOpenChange={(o) => !o && setDetailId(null)} title={detail?.symbol ?? 'Trade'} description={detail ? `${detail.direction} · ${detail.segment} · ${dateWithYear(detail.date)} ${timeShort(detail.date)}` : ''} className="max-w-xl">
        {detail && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { l: 'Net P&L', v: money(detail.net), tone: detail.net >= 0 ? 'text-gain' : 'text-loss' },
                { l: 'R multiple', v: rMultiple(detail.r), tone: 'text-ink-900' },
                { l: 'Gross', v: money(detail.grossPnl), tone: 'text-ink-900' },
                { l: 'Costs', v: money(detail.costs), tone: 'text-ink-500' },
              ].map((x) => (
                <div key={x.l} className="rounded-lg bg-paper-soft p-2.5">
                  <div className="text-[8px] uppercase tracking-[0.1em] text-ink-500">{x.l}</div>
                  <div className={cn('mono mt-1 text-xs font-semibold', x.tone)}>{x.v}</div>
                </div>
              ))}
            </div>
            <div>
              <KeyValue label="Entry / exit" value={`${money(detail.entry, true)} → ${money(detail.exit, true)}`} />
              <KeyValue label="Stop / target" value={detail.stop == null ? 'No stop recorded' : `${money(detail.stop, true)} / ${detail.target == null ? '—' : money(detail.target, true)}`} />
              <KeyValue label="Quantity" value={`${detail.qty} units`} />
              <KeyValue label="Planned risk" value={money(detail.plannedRisk)} />
              <KeyValue label="Hold time" value={`${detail.durationMin} min`} />
              <KeyValue label="Setup / emotion" value={`${detail.setup} · ${detail.emotion}`} />
              <KeyValue label="Source" value={detail.source} />
            </div>
            <TagEditor tradeId={detail.id} />
            <div className="rounded-xl bg-paper-soft p-3">
              <div className="label mb-1">Journal note</div>
              <p className="text-xs leading-6 text-ink-600">{detail.notes || 'No note was recorded for this trade.'}</p>
            </div>
            {detail.breaches.length > 0 && (
              <div>
                <div className="label mb-2">Rule breaches</div>
                <div className="space-y-2">
                  {detail.breaches.map((b) => (
                    <div key={b.rule} className="rounded-lg border border-rust-200/70 bg-rust-50/60 px-3 py-2">
                      <div className="text-[10px] font-semibold text-rust-800">{b.label}</div>
                      <div className="text-[9px] leading-4 text-ink-500">{b.detail}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="flex flex-wrap justify-end gap-2 border-t border-paper-line pt-4">
              <button type="button" className="btn-ghost !py-2 text-xs" onClick={() => setDetailId(null)}>Close</button>
              {detail.source !== 'demo' && (
                <button type="button" className="btn-ghost !py-2 text-xs text-loss hover:border-loss/40" onClick={() => { setDeleteId(detail.id); setDetailId(null); }}>
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              )}
              <button type="button" className="btn-primary !py-2 text-xs" onClick={() => openEdit(detail)}><Pencil className="h-3.5 w-3.5" /> Edit trade</button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleteId(null)}
        title="Delete this trade?"
        description={deleting ? `${deleting.symbol} on ${dateWithYear(deleting.date)} · ${money(deleting.net)} net` : ''}
      >
        <p className="text-sm leading-6 text-ink-500">This removes the trade from this browser and recalculates every score. Export a backup first if you need it.</p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={() => setDeleteId(null)}>Cancel</button>
          <button
            type="button"
            className="btn bg-loss text-paper hover:bg-loss/90"
            onClick={() => {
              if (deleteId) deleteTrade(deleteId);
              setDeleteId(null);
            }}
          >
            <Trash2 className="h-4 w-4" /> Delete trade
          </button>
        </div>
      </Modal>
    </div>
  );
}

function TradeFormModal({
  open,
  onOpenChange,
  form,
  update,
  errors,
  save,
  editing,
  preview,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  form: FormState;
  update: (patch: Partial<FormState>) => void;
  errors: string[];
  save: () => void;
  editing: boolean;
  preview: { gross: number; net: number } | null;
}) {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? 'Edit trade' : 'Log a trade'}
      description="One row is one closed trade. Costs and the stop are required for the most useful checks."
      className="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Date & time">
            <input className="input" type="datetime-local" value={form.date} onChange={(e) => update({ date: e.target.value })} />
          </Field>
          <Field label="Instrument">
            <input className="input" value={form.symbol} onChange={(e) => update({ symbol: e.target.value })} placeholder="NIFTY 24800 CE" />
          </Field>
          <Field label="Segment">
            <select className="select" value={form.segment} onChange={(e) => update({ segment: e.target.value })}>
              {SEGMENTS.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Direction">
            <select className="select" value={form.direction} onChange={(e) => update({ direction: e.target.value as 'Long' | 'Short' })}>
              <option>Long</option>
              <option>Short</option>
            </select>
          </Field>
          <Field label="Quantity" hint="units, not lots">
            <input className="input mono" type="number" min="1" value={form.qty} onChange={(e) => update({ qty: e.target.value })} />
          </Field>
          <Field label="Duration" hint="minutes">
            <input className="input mono" type="number" min="0" value={form.durationMin} onChange={(e) => update({ durationMin: e.target.value })} />
          </Field>
          <Field label="Entry" hint="₹ per unit">
            <input className="input mono" type="number" step="0.05" value={form.entry} onChange={(e) => update({ entry: e.target.value })} />
          </Field>
          <Field label="Exit" hint="₹ per unit">
            <input className="input mono" type="number" step="0.05" value={form.exit} onChange={(e) => update({ exit: e.target.value })} />
          </Field>
          <Field label="Stop" hint="optional">
            <input className="input mono" type="number" step="0.05" value={form.stop} onChange={(e) => update({ stop: e.target.value })} />
          </Field>
          <Field label="Target" hint="optional">
            <input className="input mono" type="number" step="0.05" value={form.target} onChange={(e) => update({ target: e.target.value })} />
          </Field>
          <Field label="Costs" hint="all charges, ₹">
            <input className="input mono" type="number" step="1" value={form.costs} onChange={(e) => update({ costs: e.target.value })} />
          </Field>
          <Field label="Setup">
            <select className="select" value={form.setup} onChange={(e) => update({ setup: e.target.value })}>
              {SETUPS.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Emotion at entry">
            <select className="select" value={form.emotion} onChange={(e) => update({ emotion: e.target.value })}>
              {EMOTIONS.map((e) => <option key={e}>{e}</option>)}
            </select>
          </Field>
          <div className="flex flex-col justify-end gap-2 pb-1">
            <label className="inline-flex items-center gap-2 text-[11px] text-ink-600">
              <input type="checkbox" className="h-3.5 w-3.5 accent-rust-600" checked={form.stopMoved} onChange={(e) => update({ stopMoved: e.target.checked })} />
              Stop was moved
            </label>
            <label className="inline-flex items-center gap-2 text-[11px] text-ink-600">
              <input type="checkbox" className="h-3.5 w-3.5 accent-rust-600" checked={form.followedPlan} onChange={(e) => update({ followedPlan: e.target.checked })} />
              Followed the plan
            </label>
          </div>
        </div>

        <Field label="Note" hint="why you took it, what you saw, what you'd repeat">
          <textarea className="input min-h-[80px] resize-y" value={form.notes} onChange={(e) => update({ notes: e.target.value })} placeholder="Context beats a P&L number." />
        </Field>

        {preview && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-paper-soft px-4 py-3">
            <span className="text-[10px] text-ink-500">Computed from entry, exit, quantity and costs</span>
            <span className="flex gap-4 text-[11px]">
              <span className="text-ink-500">Gross <span className={cn('mono font-semibold', preview.gross >= 0 ? 'text-gain' : 'text-loss')}>{money(preview.gross)}</span></span>
              <span className="text-ink-500">Net <span className={cn('mono font-semibold', preview.net >= 0 ? 'text-gain' : 'text-loss')}>{money(preview.net)}</span></span>
            </span>
          </div>
        )}

        {errors.length > 0 && (
          <div className="rounded-xl border border-loss/20 bg-loss-soft p-3">
            {errors.map((e) => <div key={e} className="text-[10px] text-loss">{e}</div>)}
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-paper-line pt-4">
          <button type="button" className="btn-ghost" onClick={() => onOpenChange(false)}>Cancel</button>
          <button type="button" className="btn-primary" onClick={save}>{editing ? 'Save changes' : 'Add trade'}</button>
        </div>
      </div>
    </Modal>
  );
}

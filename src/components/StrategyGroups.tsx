import { Layers, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { money, signedMoney } from '../lib/format';
import { normaliseTags } from '../lib/reports';
import { cn } from '../lib/cn';
import type { StrategyGroup, Trade } from '../lib/types';
import { makeId, useStore } from '../store/useStore';
import { Badge, Card, Field, Modal } from './ui';

const KINDS: StrategyGroup['kind'][] = ['Vertical spread', 'Iron condor', 'Straddle', 'Strangle', 'Hedge', 'Custom'];

/** Aggregate a user-confirmed multi-leg group. Net premium > 0 means a net credit was received. */
export function strategyStats(legs: Trade[]) {
  const gross = legs.reduce((s, t) => s + t.grossPnl, 0);
  const costs = legs.reduce((s, t) => s + t.costs, 0);
  const netPremium = legs.reduce((s, t) => s + (t.direction === 'Short' ? 1 : -1) * t.entry * t.qty, 0);
  return { legs: legs.length, gross, costs, net: gross - costs, netPremium, open: legs.reduce((a, t) => (t.date < a ? t.date : a), legs[0]?.date ?? '') };
}

/**
 * Multi-leg grouping is confirmed by the trader, never inferred: VIRAAM does not guess intent
 * from symbols. Max loss is not shown because it needs strikes, expiry and multiplier confirmed.
 */
export function StrategyGroups() {
  const trades = useStore((s) => s.trades);
  const strategies = useStore((s) => s.strategies);
  const saveStrategy = useStore((s) => s.saveStrategy);
  const deleteStrategy = useStore((s) => s.deleteStrategy);
  const days = useMemo(() => [...new Set(trades.map((t) => t.date.slice(0, 10)))].sort().reverse(), [trades]);
  const [open, setOpen] = useState(false);
  const [day, setDay] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [kind, setKind] = useState<StrategyGroup['kind']>('Vertical spread');
  const [name, setName] = useState('');
  const byId = useMemo(() => new Map(trades.map((t) => [t.id, t])), [trades]);
  const activeDay = day || days[0] || '';
  const candidates = trades.filter((t) => t.date.startsWith(activeDay) && (!t.strategyId || picked.includes(t.id)));

  const save = () => {
    if (picked.length < 2) return;
    saveStrategy({ id: makeId('strat'), name: name.trim().slice(0, 40) || `${kind} · ${activeDay}`, kind, tradeIds: picked, note: '' });
    setOpen(false);
    setPicked([]);
    setName('');
  };

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="h3 flex items-center gap-2"><Layers className="h-4 w-4 text-rust-500" /> Multi-leg strategies</h3>
          <p className="mt-1 text-xs text-ink-500">Group legs you traded as one position (spreads, condors, straddles, hedges). Grouping is your confirmation; VIRAAM does not infer intent.</p>
        </div>
        <button type="button" className="btn-ghost !py-2 text-xs" onClick={() => setOpen(true)} disabled={trades.length < 2}>
          <Plus className="h-3.5 w-3.5" /> Group legs
        </button>
      </div>
      {strategies.length === 0 ? (
        <p className="mt-4 text-sm text-ink-500">No strategy groups yet.</p>
      ) : (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {strategies.map((g) => {
            const legs = g.tradeIds.map((id) => byId.get(id)).filter((t): t is Trade => Boolean(t));
            const s = strategyStats(legs);
            return (
              <div key={g.id} className="rounded-xl border border-paper-line bg-paper-soft/50 p-4 text-[12px]">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-ink-900">{g.name}</div>
                    <div className="mt-0.5 flex items-center gap-2 text-ink-500"><Badge tone="neutral">{g.kind}</Badge> {s.legs} legs</div>
                  </div>
                  <button type="button" className="grid h-7 w-7 place-items-center rounded-md text-ink-500 hover:bg-loss-soft hover:text-loss" aria-label={`Ungroup ${g.name}`} onClick={() => deleteStrategy(g.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-2">
                  <div><dt className="text-ink-500">Net P&amp;L (after charges)</dt><dd className={cn('mono font-semibold', s.net >= 0 ? 'text-gain' : 'text-loss')}>{signedMoney(s.net)}</dd></div>
                  <div><dt className="text-ink-500">Net premium at entry</dt><dd className="mono text-ink-900">{s.netPremium >= 0 ? `${money(s.netPremium)} credit` : `${money(-s.netPremium)} debit`}</dd></div>
                  <div><dt className="text-ink-500">Gross</dt><dd className="mono text-ink-900">{signedMoney(s.gross)}</dd></div>
                  <div><dt className="text-ink-500">Charges</dt><dd className="mono text-ink-900">{money(s.costs)}</dd></div>
                </dl>
                <ul className="mt-3 space-y-1 border-t border-paper-line pt-2">
                  {legs.map((t) => (
                    <li key={t.id} className="flex justify-between gap-2 text-ink-600">
                      <span className="truncate">{t.direction} {t.qty} {t.symbol} @ {t.entry}</span>
                      <span className={cn('mono', t.grossPnl - t.costs >= 0 ? 'text-gain' : 'text-loss')}>{signedMoney(t.grossPnl - t.costs)}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-[10px] text-ink-500">Max theoretical loss is not shown: it needs strikes, expiry, multiplier and settlement assumptions you have not confirmed.</p>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={open} onOpenChange={setOpen} title="Group legs into a strategy" description="Pick the legs from one session. At least two.">
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Session">
              <select className="select" value={activeDay} onChange={(e) => { setDay(e.target.value); setPicked([]); }}>
                {days.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </Field>
            <Field label="Structure">
              <select className="select" value={kind} onChange={(e) => setKind(e.target.value as StrategyGroup['kind'])}>
                {KINDS.map((k) => <option key={k}>{k}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Name (optional)">
            <input className="input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder={`${kind} · ${activeDay}`} />
          </Field>
          <fieldset className="max-h-56 space-y-1.5 overflow-y-auto rounded-xl border border-paper-line p-2">
            <legend className="sr-only">Legs</legend>
            {candidates.length === 0 && <p className="p-2 text-xs text-ink-500">No ungrouped trades on this day.</p>}
            {candidates.map((t) => (
              <label key={t.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-paper-deep/50">
                <input type="checkbox" className="h-3.5 w-3.5 accent-[rgb(var(--rust-500))]" checked={picked.includes(t.id)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, t.id] : p.filter((x) => x !== t.id)))} />
                <span className="mono text-ink-500">{t.date.slice(11, 16)}</span>
                <span className="flex-1 truncate text-ink-800">{t.direction} {t.qty} {t.symbol} @ {t.entry}</span>
              </label>
            ))}
          </fieldset>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-quiet text-xs" onClick={() => setOpen(false)}>Cancel</button>
            <button type="button" className="btn-rust text-xs" onClick={save} disabled={picked.length < 2}>Save group ({picked.length} legs)</button>
          </div>
        </div>
      </Modal>
    </Card>
  );
}

/** Inline tag editor for one trade (stored on the raw trade, used by Reports filters). */
export function TagEditor({ tradeId }: { tradeId: string }) {
  const trade = useStore((s) => s.trades.find((t) => t.id === tradeId));
  const updateTrade = useStore((s) => s.updateTrade);
  const [text, setText] = useState('');
  if (!trade) return null;
  const tags = trade.tags ?? [];
  const add = () => {
    const next = normaliseTags([...tags, text].join(','));
    if (next.length !== tags.length) updateTrade({ ...trade, tags: next });
    setText('');
  };
  return (
    <div>
      <div className="label mb-1.5">Tags</div>
      <div className="flex flex-wrap items-center gap-1.5">
        {tags.map((t) => (
          <button key={t} type="button" className="chip hover:border-loss hover:text-loss" onClick={() => updateTrade({ ...trade, tags: tags.filter((x) => x !== t) })} aria-label={`Remove tag ${t}`}>
            #{t} ×
          </button>
        ))}
        <form className="flex gap-1.5" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <input className="input !w-40 !py-1 text-xs" value={text} maxLength={60} onChange={(e) => setText(e.target.value)} placeholder="Add tag, e.g. gap-day" aria-label="New tag" />
          <button type="submit" className="btn-ghost !px-3 !py-1 text-xs" disabled={!text.trim()}>Add</button>
        </form>
      </div>
    </div>
  );
}

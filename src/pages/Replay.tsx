import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, FileUp, Pause, Play, PlayCircle, SkipBack, SkipForward, Trash2 } from 'lucide-react';
import { useAnalytics } from '../hooks/useAnalytics';
import { useModel } from '../hooks/useModel';
import { readCsv, parseDateTime } from '../lib/import';
import type { AnnotatedTrade } from '../lib/rules';
import { money, rMultiple, signedMoney } from '../lib/format';
import { cn } from '../lib/cn';
import { useStore, type OhlcBar } from '../store/useStore';
import { Badge, Card, EmptyState, Segmented } from '../components/ui';

const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const fmtMin = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.round(m % 60)).padStart(2, '0')}`;
const entryMin = (t: AnnotatedTrade) => toMin(t.date.slice(11, 16));
const exitMin = (t: AnnotatedTrade) => (t.exitDate && t.exitDate.slice(0, 10) === t.day ? toMin(t.exitDate.slice(11, 16)) : entryMin(t) + Math.max(1, t.durationMin));

/** Parse a user OHLC CSV for one day. Columns: time (or datetime), open, high, low, close. */
export function parseOhlc(text: string, day: string): { bars: OhlcBar[]; errors: string[] } {
  const { headers, rows, error } = readCsv(text);
  if (error) return { bars: [], errors: [error] };
  const h = (names: string[]) => headers.find((x) => names.includes(x.trim().toLowerCase()));
  const tCol = h(['time', 'datetime', 'timestamp', 'date']);
  const cols = { o: h(['open', 'o']), hi: h(['high', 'h']), l: h(['low', 'l']), c: h(['close', 'c']) };
  if (!tCol || !cols.o || !cols.hi || !cols.l || !cols.c) return { bars: [], errors: ['Need columns: time (or datetime), open, high, low, close.'] };
  const errors: string[] = [];
  const bars: OhlcBar[] = [];
  rows.forEach((r, i) => {
    const raw = String(r[tCol] ?? '').trim();
    let t: string | null = null;
    if (/^\d{1,2}:\d{2}/.test(raw)) t = raw.slice(0, 5).padStart(5, '0');
    else {
      const iso = parseDateTime(raw);
      if (iso && iso.slice(0, 10) === day) t = iso.slice(11, 16);
      else if (iso) return; // other days are ignored, not errors
    }
    const [o, hi, l, c] = [cols.o, cols.hi, cols.l, cols.c].map((k) => Number(String(r[k as string]).replace(/,/g, '')));
    if (!t || ![o, hi, l, c].every((v) => Number.isFinite(v) && v > 0)) return void errors.push(`Row ${i + 2}: unreadable time or price.`);
    if (hi < Math.max(o, c) || l > Math.min(o, c) || l > hi) return void errors.push(`Row ${i + 2}: high/low inconsistent with open/close.`);
    bars.push({ t, o, h: hi, l, c });
  });
  bars.sort((a, b) => a.t.localeCompare(b.t));
  return { bars, errors };
}

const SPEEDS = { '1×': 2, '4×': 8, '16×': 32 } as const; // simulated minutes per real second

function Timeline({ trades, playhead, bars, selected, onSelect }: { trades: AnnotatedTrade[]; playhead: number; bars: OhlcBar[] | null; selected: string | null; onSelect: (id: string) => void }) {
  const W = 800;
  const H = 300;
  const pad = { l: 56, r: 16, t: 18, b: 28 };
  const start = Math.min(555, ...trades.map(entryMin)) - 5;
  const end = Math.max(930, ...trades.map(exitMin)) + 5;
  const x = (m: number) => pad.l + ((m - start) / (end - start)) * (W - pad.l - pad.r);

  // Cumulative realised net at each exit (step series), visible only up to the playhead.
  const events = trades.map((t) => ({ m: exitMin(t), v: t.net })).sort((a, b) => a.m - b.m);
  const steps = events.reduce<{ m: number; v: number }[]>((acc, e) => [...acc, { m: e.m, v: acc[acc.length - 1].v + e.v }], [{ m: start, v: 0 }]);
  const visibleBars = bars?.filter((b) => toMin(b.t) <= playhead) ?? null;

  const yVals = bars ? bars.flatMap((b) => [b.h, b.l]) : steps.map((s) => s.v);
  const yMin = Math.min(...yVals, bars ? Infinity : 0);
  const yMax = Math.max(...yVals, bars ? -Infinity : 0);
  const span = yMax - yMin || 1;
  const y = (v: number) => pad.t + (1 - (v - yMin) / span) * (H - pad.t - pad.b);
  const ticks = Array.from({ length: 5 }, (_, i) => yMin + (span * i) / 4);
  const hours = Array.from({ length: 8 }, (_, i) => 540 + i * 60).filter((m) => m >= start && m <= end);

  let path = '';
  if (!bars) {
    let prev = steps[0];
    path = `M${x(prev.m)},${y(prev.v)}`;
    for (const s of steps.slice(1)) {
      if (s.m > playhead) break;
      path += ` L${x(s.m)},${y(prev.v)} L${x(s.m)},${y(s.v)}`;
      prev = s;
    }
    path += ` L${x(Math.min(playhead, end))},${y(prev.v)}`;
  }
  const cw = bars ? Math.max(2, ((W - pad.l - pad.r) / Math.max(1, (end - start) / 5)) * 0.6) : 0;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full select-none" role="img" aria-label={bars ? 'Candlestick chart with trade markers up to the playhead' : 'Execution timeline: cumulative realised P&L with entry and exit markers up to the playhead'}>
      {ticks.map((v) => (
        <g key={v}>
          <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="rgb(var(--paper-line))" strokeDasharray="2 5" />
          <text x={pad.l - 6} y={y(v) + 3} textAnchor="end" fontSize="9" fill="rgb(var(--ink-500))" fontFamily="JetBrains Mono, monospace">
            {bars ? v.toFixed(1) : `${v < 0 ? '−' : ''}₹${Math.abs(v) >= 1000 ? `${(Math.abs(v) / 1000).toFixed(1)}k` : Math.abs(v).toFixed(0)}`}
          </text>
        </g>
      ))}
      {hours.map((m) => (
        <text key={m} x={x(m)} y={H - 8} textAnchor="middle" fontSize="9" fill="rgb(var(--ink-500))" fontFamily="JetBrains Mono, monospace">{fmtMin(m)}</text>
      ))}
      {!bars && <line x1={pad.l} x2={W - pad.r} y1={y(0)} y2={y(0)} stroke="rgb(var(--ink-400))" strokeWidth="0.6" />}
      {visibleBars?.map((b) => {
        const cx = x(toMin(b.t));
        const up = b.c >= b.o;
        const color = up ? 'rgb(var(--gain))' : 'rgb(var(--loss))';
        return (
          <g key={b.t}>
            <line x1={cx} x2={cx} y1={y(b.h)} y2={y(b.l)} stroke={color} strokeWidth="1" />
            <rect x={cx - cw / 2} y={y(Math.max(b.o, b.c))} width={cw} height={Math.max(1, Math.abs(y(b.o) - y(b.c)))} fill={color} />
          </g>
        );
      })}
      {!bars && <path d={path} fill="none" stroke="rgb(var(--rust-500))" strokeWidth="2" />}
      {trades.map((t) => {
        if (entryMin(t) > playhead) return null;
        const ex = exitMin(t);
        const yE = bars ? y(t.entry) : y(steps.filter((s) => s.m <= entryMin(t)).at(-1)?.v ?? 0);
        const showBreach = t.breaches.length > 0;
        const rad = 4 + Math.min(6, (t.plannedRisk / 2000) * 1.5);
        const isSel = t.id === selected;
        return (
          <g key={t.id} className="cursor-pointer" onClick={() => onSelect(t.id)}>
            {showBreach && (
              <>
                <line x1={x(entryMin(t))} x2={x(entryMin(t))} y1={pad.t} y2={H - pad.b} stroke="rgb(var(--gold))" strokeWidth="1" strokeDasharray="3 3" opacity="0.75" />
                <text x={x(entryMin(t)) + 3} y={pad.t + 8} fontSize="8.5" fill="rgb(var(--gold))">{t.breaches[0].label}</text>
              </>
            )}
            {ex > playhead && <line x1={x(entryMin(t))} x2={x(playhead)} y1={yE} y2={yE} stroke="rgb(var(--teal-500))" strokeWidth="3" opacity="0.35" />}
            <circle cx={x(entryMin(t))} cy={yE} r={rad} fill={t.direction === 'Long' ? 'rgb(var(--teal-500))' : 'rgb(var(--loss))'} stroke={isSel ? 'rgb(var(--ink-900))' : 'rgb(var(--paper-card))'} strokeWidth={isSel ? 2.5 : 1.5}>
              <title>{`${t.id} · ${t.direction} ${t.symbol} @ ${t.entry} · ${t.date.slice(11, 16)}`}</title>
            </circle>
            {ex <= playhead && (
              <path d={`M${x(ex) - 5},${(bars ? y(t.exit) : y(steps.find((s) => s.m === ex)?.v ?? 0)) - 5} l10,10 m0,-10 l-10,10`} stroke={t.net >= 0 ? 'rgb(var(--gain))' : 'rgb(var(--loss))'} strokeWidth="2">
                <title>{`${t.id} exit ${t.exit} · ${signedMoney(t.net)}`}</title>
              </path>
            )}
          </g>
        );
      })}
      <line x1={x(playhead)} x2={x(playhead)} y1={pad.t - 6} y2={H - pad.b} stroke="rgb(var(--ink-900))" strokeWidth="1.2" />
      <text x={x(playhead)} y={pad.t - 8} textAnchor="middle" fontSize="9.5" fontWeight="600" fill="rgb(var(--ink-900))">{fmtMin(playhead)}</text>
    </svg>
  );
}

export default function Replay() {
  const { analytics } = useAnalytics();
  const model = useModel();
  const ohlc = useStore((s) => s.ohlc);
  const setOhlc = useStore((s) => s.setOhlc);
  const [params, setParams] = useSearchParams();
  const days = useMemo(() => [...new Set(analytics.all.map((t) => t.day))].sort().reverse(), [analytics.all]);
  const tradeParam = params.get('trade');
  const fromTrade = analytics.all.find((t) => t.id === tradeParam);
  const day = params.get('day') && days.includes(params.get('day') as string) ? (params.get('day') as string) : fromTrade?.day ?? days[0];
  const dayTrades = useMemo(() => analytics.all.filter((t) => t.day === day), [analytics.all, day]);
  const symbols = useMemo(() => [...new Set(dayTrades.map((t) => t.symbol))], [dayTrades]);
  const [symbol, setSymbol] = useState<string>('all');
  const shown = symbol === 'all' ? dayTrades : dayTrades.filter((t) => t.symbol === symbol);
  const start = Math.min(555, ...shown.map(entryMin)) - 5;
  const end = Math.max(930, ...shown.map(exitMin)) + 5;
  const [playhead, setPlayhead] = useState(end);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<keyof typeof SPEEDS>('4×');
  const [selected, setSelected] = useState<string | null>(tradeParam);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const last = useRef<number | null>(null);

  useEffect(() => {
    setPlayhead(fromTrade && fromTrade.day === day ? exitMin(fromTrade) : end);
    setSymbol('all');
    setPlaying(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day]);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const tick = (now: number) => {
      if (last.current != null) {
        const dt = (now - last.current) / 1000;
        setPlayhead((p) => {
          const next = p + dt * SPEEDS[speed];
          if (next >= end) {
            setPlaying(false);
            return end;
          }
          return next;
        });
      }
      last.current = now;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      last.current = null;
    };
  }, [playing, speed, end]);

  if (analytics.all.length === 0) {
    return <EmptyState icon={PlayCircle} title="Nothing to replay yet" body="Load the demo or import trades to step through a session." />;
  }

  const eventTimes = [...new Set(shown.flatMap((t) => [entryMin(t), exitMin(t)]))].sort((a, b) => a - b);
  const stepTo = (dir: 1 | -1) => {
    setPlaying(false);
    const next = dir === 1 ? eventTimes.find((m) => m > playhead + 0.01) : [...eventTimes].reverse().find((m) => m < playhead - 0.01);
    setPlayhead(next ?? (dir === 1 ? end : start));
  };
  const dayIdx = days.indexOf(day);
  const goDay = (d: string) => setParams({ day: d }, { replace: true });
  const realised = shown.filter((t) => exitMin(t) <= playhead).reduce((s, t) => s + t.net, 0);
  const open = shown.filter((t) => entryMin(t) <= playhead && exitMin(t) > playhead);
  const exposure = open.reduce((s, t) => s + t.plannedRisk, 0);
  const sel = shown.find((t) => t.id === selected) ?? shown.filter((t) => t.breaches.length > 0 && entryMin(t) <= playhead).at(-1) ?? null;
  const ml = sel ? model.results.find((r) => r.tradeId === sel.id) : undefined;
  const ohlcKey = symbol !== 'all' ? `${symbol}|${day}` : null;
  const bars = ohlcKey ? ohlc[ohlcKey] ?? null : null;

  const onFile = async (f: File | undefined) => {
    if (!f || !ohlcKey) return;
    if (f.size > 1_000_000) return setUploadMsg('File is larger than 1 MB. Export one day of intraday bars.');
    const { bars: parsed, errors } = parseOhlc(await f.text(), day);
    if (parsed.length === 0) return setUploadMsg(errors[0] ?? `No bars for ${day} found in the file.`);
    setOhlc(ohlcKey, parsed);
    setUploadMsg(`${parsed.length} bars imported from ${f.name}${errors.length ? ` · ${errors.length} rows skipped` : ''}.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="label">Replay & evidence</div>
          <h2 className="mt-2 font-display text-2xl font-semibold tracking-[-0.035em] sm:text-[28px]">Step through the session as it happened.</h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-ink-500">
            Only what was known at the playhead is drawn. Without your own OHLC file this is an execution timeline: VIRAAM never fabricates candles around real trades.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className="grid h-9 w-9 place-items-center rounded-full border border-paper-line disabled:opacity-40" disabled={dayIdx >= days.length - 1} onClick={() => goDay(days[dayIdx + 1])} aria-label="Previous trading day">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <select className="select !w-auto !py-2 text-xs" value={day} onChange={(e) => goDay(e.target.value)} aria-label="Trading day">
            {days.map((d) => (
              <option key={d} value={d}>{new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}</option>
            ))}
          </select>
          <button type="button" className="grid h-9 w-9 place-items-center rounded-full border border-paper-line disabled:opacity-40" disabled={dayIdx <= 0} onClick={() => goDay(days[dayIdx - 1])} aria-label="Next trading day">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr,340px]">
        <Card className="min-w-0 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="h3">{bars ? 'Historical replay · your OHLC' : 'Execution timeline'}</h3>
              <p className="mt-0.5 text-xs text-ink-500">
                {shown.length} trades · {bars ? `${bars.length} user-imported bars for ${symbol}` : 'line = realised net P&L · ● entry (size ∝ planned risk) · ✕ exit · shaded = open exposure'}
              </p>
            </div>
            <select className="select !w-auto !py-1.5 text-xs" value={symbol} onChange={(e) => setSymbol(e.target.value)} aria-label="Instrument">
              <option value="all">All instruments</option>
              {symbols.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="mt-4 overflow-hidden rounded-xl border border-paper-line bg-paper-soft/40 p-2">
            <Timeline trades={shown} playhead={playhead} bars={bars} selected={sel?.id ?? null} onSelect={(id) => setSelected(id)} />
          </div>
          <div className="mt-4 rounded-xl border border-paper-line bg-paper-soft/50 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className="grid h-9 w-9 place-items-center rounded-lg border border-paper-line hover:bg-paper-deep" onClick={() => stepTo(-1)} aria-label="Step to previous event">
                <SkipBack className="h-4 w-4" />
              </button>
              <button
                type="button"
                className="btn-rust !h-9 !px-4 !py-0 text-xs"
                onClick={() => {
                  if (playhead >= end) setPlayhead(start);
                  setPlaying((p) => !p);
                }}
                aria-label={playing ? 'Pause' : 'Play'}
              >
                {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} {playing ? 'Pause' : 'Play'}
              </button>
              <button type="button" className="grid h-9 w-9 place-items-center rounded-lg border border-paper-line hover:bg-paper-deep" onClick={() => stepTo(1)} aria-label="Step to next event">
                <SkipForward className="h-4 w-4" />
              </button>
              <Segmented value={speed} onChange={setSpeed} options={(Object.keys(SPEEDS) as (keyof typeof SPEEDS)[]).map((k) => ({ value: k, label: k }))} />
              <span className="mono ml-auto rounded-md bg-paper-deep px-2 py-1 text-xs font-semibold text-ink-900">{fmtMin(playhead)} IST</span>
            </div>
            <input
              type="range"
              min={start}
              max={end}
              step={1}
              value={playhead}
              onChange={(e) => {
                setPlaying(false);
                setPlayhead(Number(e.target.value));
              }}
              className="mt-3 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-paper-deep accent-[rgb(var(--rust-500))]"
              aria-label="Timeline position"
              aria-valuetext={`${fmtMin(playhead)} IST`}
            />
            <div className="mt-3 grid grid-cols-3 gap-2 text-[11px]">
              <div><span className="text-ink-500">Realised</span> <span className={cn('mono font-semibold', realised >= 0 ? 'text-gain' : 'text-loss')}>{signedMoney(realised)}</span></div>
              <div><span className="text-ink-500">Open positions</span> <span className="mono font-semibold text-ink-900">{open.length}</span></div>
              <div><span className="text-ink-500">Open risk</span> <span className="mono font-semibold text-ink-900">{money(exposure)}</span></div>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-paper-line p-3 text-[11px] text-ink-500">
            <FileUp className="h-4 w-4 shrink-0" />
            {symbol === 'all' ? (
              <span>Pick one instrument to attach your own intraday OHLC (CSV: time, open, high, low, close) and replay candles.</span>
            ) : bars ? (
              <>
                <span>Showing user-imported OHLC for {symbol} on {day}. Provenance: your file, stored only in this browser.</span>
                <button type="button" className="btn-quiet !py-1 text-[11px] text-loss" onClick={() => { setOhlc(ohlcKey as string, null); setUploadMsg(null); }}>
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              </>
            ) : (
              <>
                <span>No price data for {symbol}. Attach a licensed intraday OHLC CSV you are allowed to use (≤1 MB).</span>
                <button type="button" className="btn-ghost !py-1 text-[11px]" onClick={() => fileRef.current?.click()}>Upload OHLC</button>
                <input ref={fileRef} type="file" accept=".csv,text/csv" aria-label="Upload OHLC CSV" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
              </>
            )}
            {uploadMsg && <span className="w-full text-ink-700" role="status">{uploadMsg}</span>}
          </div>
        </Card>

        <div className="space-y-5">
          <Card className="p-5">
            <h3 className="h3">Why was it flagged?</h3>
            {!sel ? (
              <p className="mt-3 text-sm text-ink-500">Select a trade marker, or move the playhead past a rule breach.</p>
            ) : (
              <div className="mt-3 space-y-3 text-[12px]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="mono text-ink-500">{sel.id}</span>
                  <span className="mono text-ink-500">{sel.date.slice(11, 16)} IST</span>
                </div>
                <div className="font-semibold text-ink-900">{sel.direction} {sel.symbol} · {sel.qty} @ {sel.entry} → {sel.exit}</div>
                <div className="grid grid-cols-3 gap-2">
                  <div><div className="text-ink-500">Net</div><div className={cn('mono font-semibold', sel.net >= 0 ? 'text-gain' : 'text-loss')}>{signedMoney(sel.net)}</div></div>
                  <div><div className="text-ink-500">R</div><div className="mono font-semibold text-ink-900">{rMultiple(sel.r)}</div></div>
                  <div><div className="text-ink-500">Planned risk</div><div className="mono font-semibold text-ink-900">{money(sel.plannedRisk)}</div></div>
                </div>
                <div>
                  <div className="mb-1.5 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-500">Rule engine <Badge tone="neutral">rule</Badge></div>
                  {sel.breaches.length === 0 ? (
                    <p className="text-ink-500">No rule breached.</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {sel.breaches.map((b) => (
                        <li key={b.rule} className="rounded-lg border border-warn-line bg-warn-soft px-2.5 py-1.5 text-warn">
                          <span className="font-semibold">{b.label}.</span> {b.detail}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <div className="mb-1.5 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-500">Anomaly model <Badge tone="teal">ML</Badge></div>
                  {model.status !== 'ok' || !ml ? (
                    <p className="text-ink-500">Model needs ≥ {model.minTrades} trades.</p>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="flex justify-between">
                        <span className="text-ink-600">Isolation score {ml.score.toFixed(3)} · rank {ml.rank}/{model.n}</span>
                        <Badge tone={ml.flagged ? 'warn' : 'neutral'}>{ml.flagged ? 'unusual' : 'typical'}</Badge>
                      </div>
                      {ml.explanations.map((e) => (
                        <div key={e.feature} className="flex justify-between gap-2 text-ink-600">
                          <span>{e.label}</span>
                          <span className="mono text-ink-900">{e.value.toFixed(2)} vs {e.baseline.toFixed(2)}</span>
                        </div>
                      ))}
                      <p className="text-[10px] text-ink-500">Split: {ml.split}. Unusual for you ≠ wrong. Evidence ≠ proof of emotion.</p>
                    </div>
                  )}
                </div>
                {sel.notes && <p className="rounded-lg bg-paper-soft p-2.5 text-ink-600">“{sel.notes}”</p>}
              </div>
            )}
          </Card>
          <Card className="p-5">
            <h3 className="h3">Trades this session</h3>
            <ul className="mt-3 space-y-1.5">
              {shown.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(t.id);
                      setPlaying(false);
                      setPlayhead(Math.max(playhead, exitMin(t)));
                    }}
                    className={cn('flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-[11px] transition', sel?.id === t.id ? 'border-rust-400 bg-rust-50' : 'border-paper-line hover:border-ink-500')}
                  >
                    <span className="mono text-ink-500">{t.date.slice(11, 16)}</span>
                    <span className="min-w-0 flex-1 truncate font-medium text-ink-800">{t.symbol}</span>
                    {t.breaches.length > 0 && <span className="h-1.5 w-1.5 rounded-full bg-gold" aria-label="rule breach" />}
                    <span className={cn('mono', t.net >= 0 ? 'text-gain' : 'text-loss')}>{signedMoney(t.net)}</span>
                  </button>
                </li>
              ))}
            </ul>
            <Link to="/app/journal" className="mt-3 inline-block text-[11px] font-semibold text-rust-600 hover:text-rust-500">Open the journal →</Link>
          </Card>
        </div>
      </div>
    </div>
  );
}

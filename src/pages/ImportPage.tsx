import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Database,
  Download,
  FileSpreadsheet,
  Lock,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import type { ColumnMap, ExecutionImport, ImportIssue, ParseResult } from '../lib/import';
import { BROKER_PRESETS, EXEC_FIELDS, guessColumnMap, importExecutions, isZerodhaTradebook, parseCsv, readCsv, toCsv } from '../lib/import';
import type { Reconciliation } from '../lib/executions';
import type { Trade } from '../lib/types';
import { dateWithYear, money } from '../lib/format';
import { cn } from '../lib/cn';
import { makeId, useStore } from '../store/useStore';
import { Badge, Card, EmptyState, Modal } from '../components/ui';

function templateCsv(): string {
  const sample: Trade = {
    id: 'template-1',
    date: '2026-11-20T09:35',
    symbol: 'NIFTY 24800 CE',
    segment: 'Index Options',
    direction: 'Long',
    qty: 75,
    entry: 120,
    exit: 132,
    stop: 110,
    target: 150,
    grossPnl: 900,
    costs: 380,
    setup: 'Opening range breakout',
    emotion: 'Calm',
    plannedRisk: 750,
    durationMin: 35,
    stopMoved: false,
    followedPlan: true,
    notes: 'Example row — replace with your own trade.',
    source: 'manual',
  };
  return toCsv([sample]);
}

function download(name: string, content: string, type = 'text/csv;charset=utf-8;') {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

const SAMPLE_TRADEBOOK = `symbol,isin,trade_date,exchange,segment,series,trade_type,auction,quantity,price,trade_id,order_id,order_execution_time
NIFTY26DEC24800CE,,2026-11-23,NSE,FO,,buy,false,75,120.5,T1001,O501,2026-11-23T09:31:04
NIFTY26DEC24800CE,,2026-11-23,NSE,FO,,buy,false,75,121,T1002,O501,2026-11-23T09:31:05
NIFTY26DEC24800CE,,2026-11-23,NSE,FO,,sell,false,150,128.25,T1003,O502,2026-11-23T10:02:40
BANKNIFTY26DECFUT,,2026-11-23,NSE,FO,,sell,false,35,55210,T1004,O503,2026-11-23T11:05:12
BANKNIFTY26DECFUT,,2026-11-23,NSE,FO,,buy,false,35,55080,T1005,O504,2026-11-23T11:48:30
RELIANCE,,2026-11-24,NSE,EQ,EQ,buy,false,100,1462.1,T1006,O505,2026-11-24T09:45:00
RELIANCE,,2026-11-24,NSE,EQ,EQ,sell,false,160,1471.4,T1007,O506,2026-11-24T13:20:11
RELIANCE,,2026-11-24,NSE,EQ,EQ,buy,false,60,1468,T1008,O507,2026-11-24T14:40:00
INFY,,2026-11-24,NSE,EQ,EQ,buy,false,40,1890,T1009,O508,2026-11-24T10:10:00
`;

function ReconciliationCard({ r }: { r: Reconciliation }) {
  const checkOk = Math.abs(r.grossFlat - r.grossCheck) < 0.01;
  const rows: [string, string, boolean?][] = [
    ['Executions read', String(r.executionsRead)],
    ['Executions used', String(r.executionsUsed)],
    ['Duplicates skipped', String(r.duplicatesSkipped)],
    ['Already imported earlier', String(r.alreadyImported)],
    ['Invalid rows', String(r.invalidRows)],
    ['Closed round trips', String(r.closedTrades)],
    ['Open positions kept aside', String(r.openPositions)],
    ['Buy value', money(r.buyValue, true)],
    ['Sell value', money(r.sellValue, true)],
    ['Gross realised (FIFO)', money(r.grossRealised, true)],
    ['Cash-flow check (flat instruments)', `${money(r.grossFlat, true)} vs ${money(r.grossCheck, true)}`, checkOk],
    ['Quantity balance', r.balanced ? 'bought − sold = open qty' : 'mismatch', r.balanced],
    ['Charges calculated', money(r.calculatedCharges, true)],
    ['Charges reported in file', r.reportedCharges == null ? 'not in file' : `${money(r.reportedCharges, true)} (diff ${money(r.reportedCharges - r.calculatedCharges, true)})`],
  ];
  const b = r.chargeBreakdown;
  return (
    <div className="rounded-xl border border-paper-line bg-paper-soft/40 p-4">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-semibold text-ink-900">Reconciliation</h4>
        <Badge tone={checkOk && r.balanced ? 'gain' : 'warn'}>{checkOk && r.balanced ? 'balanced' : 'review'}</Badge>
      </div>
      <dl className="mt-3 grid gap-x-6 gap-y-1.5 text-[11px] sm:grid-cols-2">
        {rows.map(([k, v, ok]) => (
          <div key={k} className="flex justify-between gap-3 border-b border-paper-line/50 py-1">
            <dt className="text-ink-500">{k}</dt>
            <dd className={cn('mono text-right', ok === false ? 'text-loss' : ok ? 'text-gain' : 'text-ink-900')}>{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 text-[10px] leading-5 text-ink-500">
        Calculated charges: brokerage {money(b.brokerage, true)} · STT {money(b.stt, true)} · exchange {money(b.exchange, true)} · SEBI {money(b.sebi, true)} · stamp {money(b.stamp, true)} · GST {money(b.gst, true)}. Schedule: NSE rates as listed on zerodha.com/charges (28 Nov 2026); brokerage at Zerodha rates. DP charges on delivery sells are not included.
      </div>
    </div>
  );
}

function IssueList({ issues }: { issues: ImportIssue[] }) {
  if (issues.length === 0) return null;
  return (
    <div className="rounded-xl border border-warn-line bg-warn-soft p-3.5">
      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-warn">
        <AlertTriangle className="h-3.5 w-3.5" /> {issues.length} row{issues.length > 1 ? 's' : ''} need attention
      </div>
      <div className="mt-2 max-h-32 space-y-1 overflow-y-auto scroll-thin">
        {issues.map((i, idx) => (
          <div key={`${i.row}-${idx}`} className="text-[10px] leading-4 text-warn">
            {i.row > 0 ? `Row ${i.row}: ` : ''}{i.message}
          </div>
        ))}
      </div>
    </div>
  );
}

function PreviewTable({ trades }: { trades: Trade[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[620px]">
        <thead>
          <tr className="border-b border-paper-line text-left text-[9px] uppercase tracking-[0.1em] text-ink-500">
            <th className="py-2.5 pr-3 font-semibold">Date</th>
            <th className="py-2.5 pr-3 font-semibold">Instrument</th>
            <th className="py-2.5 pr-3 font-semibold">Direction</th>
            <th className="py-2.5 pr-3 text-right font-semibold">Qty</th>
            <th className="py-2.5 pr-3 text-right font-semibold">Gross</th>
            <th className="py-2.5 pr-3 text-right font-semibold">Costs</th>
            <th className="py-2.5 text-right font-semibold">Net</th>
          </tr>
        </thead>
        <tbody>
          {trades.slice(0, 8).map((t) => (
            <tr key={t.id} className="border-b border-paper-line/60 last:border-0">
              <td className="whitespace-nowrap py-2.5 pr-3 text-[10px] text-ink-600">{dateWithYear(t.date)}</td>
              <td className="py-2.5 pr-3 text-[10px] font-medium text-ink-900">{t.symbol}</td>
              <td className="py-2.5 pr-3 text-[10px] text-ink-600">{t.direction}</td>
              <td className="mono py-2.5 pr-3 text-right text-[10px] text-ink-600">{t.qty}</td>
              <td className={cn('mono py-2.5 pr-3 text-right text-[10px]', t.grossPnl >= 0 ? 'text-gain' : 'text-loss')}>{money(t.grossPnl)}</td>
              <td className="mono py-2.5 pr-3 text-right text-[10px] text-ink-500">{money(t.costs)}</td>
              <td className={cn('mono py-2.5 text-right text-[10px] font-semibold', t.grossPnl - t.costs >= 0 ? 'text-gain' : 'text-loss')}>{money(t.grossPnl - t.costs)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ImportPage() {
  const trades = useStore((s) => s.trades);
  const rules = useStore((s) => s.rules);
  const importTrades = useStore((s) => s.importTrades);
  const clearTrades = useStore((s) => s.clearTrades);
  const loadDemo = useStore((s) => s.loadDemo);
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState('');
  const [mode, setMode] = useState<'append' | 'replace'>('append');
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');
  const [imported, setImported] = useState<number | null>(null);
  const [clearOpen, setClearOpen] = useState(false);

  const batches = useStore((s) => s.batches);
  const undoBatch = useStore((s) => s.undoBatch);
  const [raw, setRaw] = useState<{ headers: string[]; rows: Record<string, string>[]; text: string } | null>(null);
  const [kind, setKind] = useState<'executions' | 'closed'>('executions');
  const [map, setMap] = useState<ColumnMap>({});
  const known = useMemo(() => new Set(batches.flatMap((b) => b.executionKeys)), [batches]);

  const result: (ParseResult & Partial<Pick<ExecutionImport, 'open' | 'report'>>) | null = useMemo(() => {
    if (!raw) return null;
    if (kind === 'closed') return parseCsv(raw.text);
    return importExecutions(raw.rows, map, {
      batchId: 'preview', // ids are re-stamped with a real batch id on import
      known,
      label: isZerodhaTradebook(raw.headers) ? 'Zerodha tradebook' : 'Broker CSV',
      detected: isZerodhaTradebook(raw.headers) ? 'zerodha' : 'executions',
    });
  }, [raw, kind, map, known]);

  const resetFile = () => {
    setRaw(null);
    setFileName('');
    if (fileRef.current) fileRef.current.value = '';
  };

  const loadText = (text: string, name: string) => {
    const { headers, rows, error: err } = readCsv(text);
    if (err) {
      setError(`Could not read the CSV: ${err}`);
      return;
    }
    if (rows.length > 50000) {
      setError('More than 50,000 rows. Split the export into smaller date ranges.');
      return;
    }
    const lower = headers.map((h) => h.toLowerCase());
    const closed = ['date', 'symbol', 'direction', 'entry', 'exit'].every((h) => lower.includes(h));
    setKind(closed ? 'closed' : 'executions');
    setMap(isZerodhaTradebook(headers) ? Object.fromEntries(Object.entries(BROKER_PRESETS[0].map).filter(([, v]) => headers.includes(v as string))) : guessColumnMap(headers));
    setRaw({ headers, rows, text });
    setFileName(name);
  };

  const handleFile = async (file: File) => {
    setError('');
    setImported(null);
    setRaw(null);
    if (file.size > 8 * 1024 * 1024) {
      setError('That file is larger than 8 MB. Split it into smaller date ranges.');
      return;
    }
    if (!/\.csv$/i.test(file.name)) {
      setError('VIRAAM reads CSV only. Export the tradebook as CSV from your broker, then retry.');
      return;
    }
    loadText(await file.text(), file.name);
  };

  const confirmImport = () => {
    if (!result || result.trades.length === 0) return;
    if (mode === 'replace') clearTrades();
    const batchId = makeId('batch');
    const stamped = result.trades.map((t, i) => ({ ...t, id: `${batchId}-${i + 1}`, batchId }));
    importTrades(stamped, {
      id: batchId,
      at: new Date().toISOString(),
      fileName: fileName || 'pasted.csv',
      format: kind === 'closed' ? 'closed trades' : String(result.detected),
      tradeIds: stamped.map((t) => t.id),
      executionKeys: stamped.flatMap((t) => t.executionIds ?? []),
    });
    setImported(stamped.length);
    resetFile();
  };

  const downloadJson = () => {
    const payload = {
      app: 'Viraam',
      version: 1,
      exportedAt: new Date().toISOString(),
      profile: useStore.getState().profile,
      rules,
      trades,
    };
    download(`viraam-export-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(payload, null, 2), 'application/json');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="label">Bring your own evidence</div>
          <h2 className="mt-2 font-display text-2xl font-semibold tracking-[-0.035em] sm:text-[28px]">A CSV, not your broker password.</h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-ink-500">
            Viraam reads the file in this browser. Nothing is uploaded, and there is no broker connection or order permission to revoke.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone="teal"><Lock className="h-3 w-3" /> Local parsing</Badge>
          <Badge tone="neutral">CSV only</Badge>
        </div>
      </div>

      {imported !== null && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs text-teal-800">
          <span className="flex items-center gap-2"><Check className="h-4 w-4" /> {imported} trades imported. Dashboard and every score now use them.</span>
          <Link to="/app/dashboard" className="font-semibold underline underline-offset-2">Open dashboard →</Link>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1.25fr_0.75fr]">
        <Card className="p-5 sm:p-6">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const file = e.dataTransfer.files[0];
              if (file) void handleFile(file);
            }}
            className={cn(
              'grid place-items-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition',
              dragging ? 'border-rust-400 bg-rust-50/60' : 'border-paper-line bg-paper-soft/50',
            )}
          >
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-paper-card text-rust-600 shadow-card">
              <Upload className="h-6 w-6" strokeWidth={1.6} />
            </span>
            <h3 className="mt-4 font-display text-xl font-semibold tracking-[-0.02em]">Drop a tradebook CSV</h3>
            <p className="mt-1.5 max-w-sm text-xs leading-5 text-ink-500">
              Zerodha Console tradebook (verified), any broker fill export via column mapping, or the closed-trade template. Parsed locally; kept only if you import.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button type="button" className="btn-primary !py-2.5 text-xs" onClick={() => fileRef.current?.click()}>
                <FileSpreadsheet className="h-4 w-4" /> Choose a CSV
              </button>
              <button type="button" className="btn-ghost !py-2.5 text-xs" onClick={() => download('viraam-import-template.csv', templateCsv())}>
                <Download className="h-3.5 w-3.5" /> Closed-trade template
              </button>
              <button type="button" className="btn-ghost !py-2.5 text-xs" onClick={() => download('viraam-sample-zerodha-tradebook.csv', SAMPLE_TRADEBOOK)}>
                <Download className="h-3.5 w-3.5" /> Sample tradebook
              </button>
              <button type="button" className="btn-quiet !py-2.5 text-xs" onClick={() => { setError(''); setImported(null); loadText(SAMPLE_TRADEBOOK, 'sample-zerodha-tradebook.csv'); }}>
                Try the sample now
              </button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              aria-label="Choose a CSV file to import"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFile(file);
              }}
            />
            {fileName && <div className="mt-3 text-[10px] text-ink-500">Selected: {fileName}</div>}
          </div>

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-loss/20 bg-loss-soft p-3 text-[11px] leading-5 text-loss">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
            </div>
          )}

          {result && (
            <div className="mt-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={result.trades.length ? 'teal' : 'warn'}>
                    {result.trades.length ? `${result.trades.length} valid trades` : 'No valid trades'}
                  </Badge>
                  <Badge tone="neutral">Detected: {result.detected}</Badge>
                  <span className="text-[10px] text-ink-500">{result.totalRows} data rows read</span>
                </div>
                {result.trades.length > 0 && (
                  <div className="flex gap-1 rounded-full border border-paper-line bg-paper-soft p-0.5">
                    {(['append', 'replace'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMode(m)}
                        className={cn('rounded-full px-3 py-1.5 text-[10px] font-semibold transition', mode === m ? 'bg-ink-900 text-paper-soft' : 'text-ink-500 hover:text-ink-900')}
                      >
                        {m === 'append' ? 'Append' : 'Replace'}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {raw && (
                <div className="rounded-xl border border-paper-line p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm font-semibold text-ink-900">How should this file be read?</h4>
                    <div className="flex gap-1 rounded-full border border-paper-line bg-paper-soft p-0.5" role="group" aria-label="File type">
                      {([['executions', 'One row per fill'], ['closed', 'One row per closed trade']] as const).map(([k, l]) => (
                        <button key={k} type="button" onClick={() => setKind(k)} aria-pressed={kind === k} className={cn('rounded-full px-3 py-1.5 text-[10px] font-semibold transition', kind === k ? 'bg-ink-900 text-paper' : 'text-ink-500 hover:text-ink-900')}>
                          {l}
                        </button>
                      ))}
                    </div>
                  </div>
                  {kind === 'executions' ? (
                    <>
                      <p className="mt-2 text-[11px] text-ink-500">
                        {isZerodhaTradebook(raw.headers) ? 'Zerodha Console tradebook detected (verified schema). ' : 'Map your columns. Guesses are pre-filled; confirm each one. '}
                        Required fields are marked *.
                      </p>
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        {EXEC_FIELDS.map((f) => (
                          <label key={f.key} className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="text-ink-700" title={f.hint}>{f.label}{f.required ? ' *' : ''}</span>
                            <select
                              className={cn('select !w-44 !py-1.5 text-[11px]', f.required && !map[f.key] && '!border-loss')}
                              value={map[f.key] ?? ''}
                              onChange={(e) => setMap((m) => ({ ...m, [f.key]: e.target.value || undefined }))}
                              aria-label={`Column for ${f.label}`}
                            >
                              <option value="">— not in file —</option>
                              {raw.headers.map((h) => <option key={h} value={h}>{h}</option>)}
                            </select>
                          </label>
                        ))}
                      </div>
                    </>
                  ) : (
                    <p className="mt-2 text-[11px] text-ink-500">Closed-trade rows use the VIRAAM template columns (date, symbol, direction, qty, entry, exit, costs, stop…). Costs you provide are used as-is.</p>
                  )}
                </div>
              )}

              <IssueList issues={result.issues} />

              {result.report && <ReconciliationCard r={result.report} />}

              {result.trades.length > 0 && (
                <>
                  <div className="rounded-xl border border-paper-line">
                    <PreviewTable trades={result.trades} />
                  </div>
                  {result.trades.length > 8 && (
                    <p className="text-[10px] text-ink-500">Previewing 8 of {result.trades.length} rows. All valid rows will import.</p>
                  )}
                  {kind === 'executions' && (
                    <div className="rounded-xl border border-warn-line bg-warn-soft p-3 text-[10px] leading-5 text-warn">
                      Fills are matched FIFO per instrument in both directions; a round trip runs from flat to flat. Stops are not in broker files, so risk rules stay unevaluated until you add a stop in the journal. Charges are calculated from the published schedule unless the file reports them. Reconcile with your contract note.
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="btn-rust !py-2.5 text-xs" onClick={confirmImport}>
                      <Upload className="h-4 w-4" /> {mode === 'replace' ? 'Replace journal with import' : 'Add to journal'}
                    </button>
                    <button
                      type="button"
                      className="btn-quiet !py-2.5 text-xs"
                      onClick={resetFile}
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Clear preview
                    </button>
                  </div>
                  {mode === 'replace' && (
                    <p className="text-[10px] text-loss">Replace removes all {trades.length} trades currently stored, including the demo, before importing.</p>
                  )}
                </>
              )}
            </div>
          )}
        </Card>

        <div className="space-y-4">
          {batches.length > 0 && (
            <Card className="p-5">
              <h3 className="h3 text-base">Import history</h3>
              <ul className="mt-3 space-y-2">
                {batches.map((b) => (
                  <li key={b.id} className="flex items-center justify-between gap-2 rounded-lg border border-paper-line px-3 py-2 text-[11px]">
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-ink-800">{b.fileName}</span>
                      <span className="text-ink-500">{b.tradeIds.length} trades · {b.format} · {dateWithYear(b.at)}</span>
                    </span>
                    <button type="button" className="btn-quiet !px-2 !py-1 text-[11px] text-loss" onClick={() => undoBatch(b.id)} aria-label={`Undo import of ${b.fileName}`}>
                      <RotateCcw className="h-3.5 w-3.5" /> Undo
                    </button>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[10px] text-ink-500">Undo removes exactly the trades that import created. Re-importing the same file skips executions already imported.</p>
            </Card>
          )}
          <Card className="p-5">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-rust-600" />
              <h3 className="h3 text-base">Current journal</h3>
            </div>
            <div className="mt-4 space-y-2">
              {[
                { l: 'Trades stored', v: String(trades.length) },
                { l: 'Demo rows', v: String(trades.filter((t) => t.source === 'demo').length) },
                { l: 'Imported rows', v: String(trades.filter((t) => t.source === 'import').length) },
                { l: 'Manual rows', v: String(trades.filter((t) => t.source === 'manual').length) },
              ].map((x) => (
                <div key={x.l} className="flex items-center justify-between border-b border-paper-line/70 py-2 last:border-0">
                  <span className="text-[11px] text-ink-500">{x.l}</span>
                  <span className="mono text-xs font-semibold text-ink-900">{x.v}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-col gap-2">
              <button type="button" className="btn-ghost !py-2 text-[11px]" onClick={downloadJson} disabled={trades.length === 0}>
                <Download className="h-3.5 w-3.5" /> Export JSON backup
              </button>
              <button type="button" className="btn-ghost !py-2 text-[11px]" onClick={() => download('viraam-journal.csv', toCsv(trades))} disabled={trades.length === 0}>
                <Download className="h-3.5 w-3.5" /> Export CSV
              </button>
              <button type="button" className="btn-quiet !py-2 text-[11px]" onClick={loadDemo}>
                <RotateCcw className="h-3.5 w-3.5" /> Reload the 90-day demo
              </button>
              <button type="button" className="btn-quiet !py-2 text-[11px] text-loss hover:bg-loss-soft" onClick={() => setClearOpen(true)} disabled={trades.length === 0}>
                <Trash2 className="h-3.5 w-3.5" /> Delete all trades
              </button>
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-500">
              <ShieldCheck className="h-3.5 w-3.5 text-teal-600" /> What happens to the file
            </div>
            <ol className="mt-3 space-y-2.5 text-[10px] leading-5 text-ink-500">
              <li><span className="font-semibold text-ink-700">1.</span> The browser reads it with PapaParse.</li>
              <li><span className="font-semibold text-ink-700">2.</span> Zod validates each row; bad rows are listed, not silently dropped.</li>
              <li><span className="font-semibold text-ink-700">3.</span> Only on your click, valid rows are written to localStorage.</li>
              <li><span className="font-semibold text-ink-700">4.</span> The file itself is never stored or sent anywhere.</li>
            </ol>
            <p className="mt-3 border-t border-paper-line pt-3 text-[9px] leading-4 text-ink-500">
              Avoid importing files that contain PAN, client IDs or account numbers. Viraam only needs the trade columns.
            </p>
          </Card>

          <Card className="p-5">
            <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-500">Column contract</div>
            <div className="mt-3 space-y-2 text-[10px] leading-5 text-ink-500">
              <p><span className="mono rounded bg-paper-soft px-1 py-0.5 text-ink-700">date</span> ISO date-time, e.g. 2026-11-20T09:35</p>
              <p><span className="mono rounded bg-paper-soft px-1 py-0.5 text-ink-700">symbol, direction, qty, entry, exit</span> required</p>
              <p><span className="mono rounded bg-paper-soft px-1 py-0.5 text-ink-700">costs, stop, target, setup, emotion, notes</span> optional but recommended</p>
              <p className="text-ink-400">One row equals one closed trade. Direction is Long or Short. Quantity is units, not lots.</p>
            </div>
          </Card>
        </div>
      </div>

      {trades.length === 0 && !result && (
        <EmptyState
          icon={FileSpreadsheet}
          title="No journal in this browser yet"
          body="Download the template, add a few trades, and import. Or open the deterministic demo to see every screen first."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" className="btn-rust" onClick={loadDemo}>Load the demo</button>
              <Link to="/app/dashboard" className="btn-ghost">Skip for now <ArrowRight className="h-4 w-4" /></Link>
            </div>
          }
        />
      )}

      <Modal
        open={clearOpen}
        onOpenChange={setClearOpen}
        title="Delete every trade?"
        description="This clears the local journal, including demo and imported rows. Your profile and rules stay."
      >
        <p className="text-sm leading-6 text-ink-500">Export a CSV or JSON backup first — this cannot be undone. Analytics will return to the empty state immediately.</p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={() => setClearOpen(false)}>Cancel</button>
          <button
            type="button"
            className="btn bg-loss text-paper hover:bg-loss/90"
            onClick={() => {
              clearTrades();
              setClearOpen(false);
              setImported(null);
            }}
          >
            <Trash2 className="h-4 w-4" /> Delete all trades
          </button>
        </div>
      </Modal>
    </div>
  );
}

import { useRef, useState } from 'react';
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
import type { ImportIssue, ParseResult } from '../lib/import';
import { parseCsv, parseZerodhaTradebook, toCsv } from '../lib/import';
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
  const [result, setResult] = useState<ParseResult | null>(null);
  const [mode, setMode] = useState<'append' | 'replace'>('append');
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');
  const [imported, setImported] = useState<number | null>(null);
  const [clearOpen, setClearOpen] = useState(false);

  const handleFile = async (file: File) => {
    setError('');
    setImported(null);
    setResult(null);
    setFileName(file.name);
    if (file.size > 8 * 1024 * 1024) {
      setError('That file is larger than 8 MB. Split it into smaller date ranges.');
      return;
    }
    if (!/\.csv$/i.test(file.name)) {
      setError('Viraam reads CSV only. Export the tradebook as CSV from your broker, then retry.');
      return;
    }
    const text = await file.text();
    const looksZerodha = /trade_type/i.test(text) && /order_execution_time/i.test(text);
    const parsed = looksZerodha ? parseZerodhaTradebook(text) : parseCsv(text);
    if (parsed.detected === 'zerodha' && parsed.trades.length === 0 && parsed.issues[0]?.message.includes('broker import path')) {
      setResult(parseZerodhaTradebook(text));
      return;
    }
    setResult(parsed);
  };

  const confirmImport = () => {
    if (!result || result.trades.length === 0) return;
    if (mode === 'replace') clearTrades();
    const stamped = result.trades.map((t) => ({ ...t, id: makeId(t.id.split('-')[0] || 'import') }));
    importTrades(stamped);
    setImported(stamped.length);
    setResult(null);
    setFileName('');
    if (fileRef.current) fileRef.current.value = '';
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
              Zerodha Console tradebook or the Viraam template. Files are parsed locally and kept only if you choose to import.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button type="button" className="btn-primary !py-2.5 text-xs" onClick={() => fileRef.current?.click()}>
                <FileSpreadsheet className="h-4 w-4" /> Choose a CSV
              </button>
              <button type="button" className="btn-ghost !py-2.5 text-xs" onClick={() => download('viraam-import-template.csv', templateCsv())}>
                <Download className="h-3.5 w-3.5" /> Download template
              </button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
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

              <IssueList issues={result.issues} />

              {result.trades.length > 0 && (
                <>
                  <div className="rounded-xl border border-paper-line">
                    <PreviewTable trades={result.trades} />
                  </div>
                  {result.trades.length > 8 && (
                    <p className="text-[10px] text-ink-500">Previewing 8 of {result.trades.length} rows. All valid rows will import.</p>
                  )}
                  {result.detected === 'zerodha' && (
                    <div className="rounded-xl border border-warn-line bg-warn-soft p-3 text-[10px] leading-5 text-warn">
                      Zerodha matching is a beta: fills are paired FIFO by symbol. Open positions and same-day short-first sequences may be skipped or simplified. Charges are estimated from turnover because the tradebook does not include them. Reconcile with the contract note.
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="btn-rust !py-2.5 text-xs" onClick={confirmImport}>
                      <Upload className="h-4 w-4" /> {mode === 'replace' ? 'Replace journal with import' : 'Add to journal'}
                    </button>
                    <button
                      type="button"
                      className="btn-quiet !py-2.5 text-xs"
                      onClick={() => {
                        setResult(null);
                        setFileName('');
                        if (fileRef.current) fileRef.current.value = '';
                      }}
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

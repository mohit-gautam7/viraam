import { useEffect, useState } from 'react';
import { Card } from '../components/ui';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { getMarketQuote, getMarketSeries, type MarketQuote, type MarketSeries } from '../lib/dataProviders';

const SYMBOLS = ['NIFTY 50', 'BANK NIFTY', 'INDIA VIX'];

export default function MarketContext() {
  const [quotes, setQuotes] = useState<MarketQuote[]>([]);
  const [series, setSeries] = useState<Record<string, MarketSeries>>({});
  const [selected, setSelected] = useState('NIFTY 50');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const qs = await Promise.all(SYMBOLS.map((s) => getMarketQuote(s)));
      const ss: Record<string, MarketSeries> = {};
      for (const s of SYMBOLS) {
        const r = await getMarketSeries(s, 30);
        if (r) ss[s] = r;
      }
      if (!cancelled) {
        setQuotes(qs.filter(Boolean) as MarketQuote[]);
        setSeries(ss);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const sel = series[selected];
  const chartData = sel?.bars.map((b) => ({ date: b.date.slice(5), close: b.close })) ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-ink-900">Market context</h1>
        <p className="mt-1 text-sm text-ink-500">
          Historical market reference data. Not live prices. Every series shows its provider, timestamp and freshness.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {quotes.map((q) => (
          <Card key={q.symbol} className="p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-ink-500">{q.symbol}</div>
            <div className="mt-1 font-display text-2xl font-semibold tabular-nums text-ink-900">{q.price.toLocaleString('en-IN')}</div>
            <div className={`mt-1 text-sm tabular-nums ${q.change >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
              {q.change >= 0 ? '+' : ''}{q.change.toFixed(2)} ({q.changePct.toFixed(2)}%)
            </div>
            <div className="mt-2 text-[10px] text-ink-400">
              {q.provenance.provider} · {q.provenance.freshness} · {q.provenance.marketTimestamp}
            </div>
          </Card>
        ))}
      </div>

      <Card className="p-4">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {SYMBOLS.map((s) => (
            <button
              key={s}
              onClick={() => setSelected(s)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${selected === s ? 'bg-ink-900 text-paper-soft' : 'bg-paper-deep/40 text-ink-700 hover:bg-paper-deep'}`}
            >
              {s}
            </button>
          ))}
        </div>
        <div>
          <div className="mb-2 text-sm font-semibold text-ink-900">{selected} — last 30 trading days</div>
          <div className="mb-2 text-[10px] text-ink-400">{sel?.provenance.license}</div>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--paper-line))" />
              <XAxis dataKey="date" tick={{ fontSize: 10, fill: 'rgb(var(--ink-500))' }} />
              <YAxis tick={{ fontSize: 10, fill: 'rgb(var(--ink-500))' }} domain={['auto', 'auto']} />
              <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }} />
              <Line type="monotone" dataKey="close" stroke="rgb(var(--rust-500))" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        {sel && (
          <div className="mt-3 text-[10px] text-ink-400">
            Provider: {sel.provenance.provider} · Kind: {sel.provenance.kind} · Last updated: {sel.provenance.lastUpdated} · License: {sel.provenance.license}
          </div>
        )}
      </Card>

      <Card className="p-4">
        <h3 className="font-display text-sm font-semibold text-ink-900">How to use market context</h3>
        <p className="mt-2 text-xs text-ink-600">
          Market context is reference only. It does not generate trade recommendations. Use it to understand the environment your trades occurred in. Live data requires broker/exchange credentials and is not enabled in this public demo; the embedded series is a clearly labelled historical sample.
        </p>
      </Card>
    </div>
  );
}

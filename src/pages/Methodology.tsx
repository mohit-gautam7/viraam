import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  BrainCircuit,
  Calculator,
  Database,
  ExternalLink,
  Lock,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import { Badge, Card, Disclosure, KeyValue } from '../components/ui';

const RULES = [
  { id: 'risk', name: 'Risk above plan', test: 'planned risk > capital × risk % × 1.02', weight: '2' },
  { id: 'daily-loss', name: 'Daily loss limit', test: 'cumulative same-day net < −capital × daily limit %', weight: '3' },
  { id: 'overtrade', name: 'Overtrading', test: 'entry number in a day > max trades per day', weight: '1.5' },
  { id: 'revenge', name: 'Revenge sequence', test: 'entry after a losing trade with equal or larger planned risk, or tagged Revenge', weight: '2' },
  { id: 'outside-window', name: 'Outside window', test: 'entry time outside the configured session window', weight: '1' },
  { id: 'no-stop', name: 'No stop recorded', test: 'stop is null or ≤ 0', weight: '2' },
  { id: 'stop-moved', name: 'Stop moved', test: 'trade flagged stopMoved', weight: '3' },
  { id: 'min-rr', name: 'Reward below minimum', test: 'planned reward ÷ planned risk < minimum R:R', weight: '1' },
  { id: 'loss-streak', name: 'Loss-streak continuation', test: 'entry after N consecutive losses at or above the cooling-off threshold', weight: '2' },
];

export default function Methodology() {
  return (
    <div className="space-y-6">
      <div className="max-w-3xl">
        <div className="label">Audit this prototype</div>
        <h2 className="mt-2 font-display text-2xl font-semibold tracking-[-0.035em] sm:text-[28px]">Every number has a definition.</h2>
        <p className="mt-1.5 text-sm leading-6 text-ink-500">
          Viraam is a decision-support prototype, not a validated psychometric instrument or an investment adviser. This page states what is measured, how, and where the reasoning stops.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {[
          { icon: Calculator, title: 'Deterministic', body: 'The same trades and rules always produce the same score, patterns and assistant answer. No model sampling, no API.' },
          { icon: Lock, title: 'Local by default', body: 'Trades, rules and reviews live in localStorage. There is no server, account, analytics tag or outbound trade data.' },
          { icon: Scale, title: 'Association, not proof', body: 'A rule-linked loss is a signal to test, not a counterfactual claim about recovered profit.' },
        ].map((x) => (
          <Card key={x.title} className="p-5">
            <x.icon className="h-5 w-5 text-rust-600" strokeWidth={1.7} />
            <h3 className="mt-3 font-display text-lg font-semibold tracking-[-0.02em]">{x.title}</h3>
            <p className="mt-1.5 text-[11px] leading-5 text-ink-500">{x.body}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.12fr_0.88fr]">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-rust-600" />
            <div>
              <div className="label">Rule engine</div>
              <h3 className="font-display text-lg font-semibold tracking-[-0.02em]">Nine checks, one direction of inference</h3>
            </div>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px]">
              <thead>
                <tr className="border-b border-paper-line text-left text-[9px] uppercase tracking-[0.1em] text-ink-500">
                  <th className="py-2.5 pr-3 font-semibold">Rule</th>
                  <th className="py-2.5 pr-3 font-semibold">Test applied per trade</th>
                  <th className="py-2.5 text-right font-semibold">Score weight</th>
                </tr>
              </thead>
              <tbody>
                {RULES.map((r) => (
                  <tr key={r.id} className="border-b border-paper-line/60 last:border-0">
                    <td className="py-2.5 pr-3 text-[10px] font-medium text-ink-800">{r.name}</td>
                    <td className="py-2.5 pr-3 text-[10px] leading-5 text-ink-500">{r.test}</td>
                    <td className="mono py-2.5 text-right text-[10px] text-ink-600">{r.weight}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[10px] leading-5 text-ink-500">
            Rules are user-editable. Historical annotations recalculate immediately because rules are applied to raw trades, never baked into the record.
          </p>
        </Card>

        <div className="space-y-4">
          <Card className="p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-rust-600" />
              <h3 className="font-display text-lg font-semibold tracking-[-0.02em]">Discipline score</h3>
            </div>
            <div className="mt-4 rounded-xl bg-paper-soft p-4">
              <div className="mono text-center text-[13px] leading-7 text-ink-800">
                score = 0.35·clean + 0.25·severity + 0.20·risk + 0.20·session
              </div>
            </div>
            <p className="mt-3 text-[11px] leading-5 text-ink-500">
              Each component is 0–100: clean-trade rate; severity-weighted adherence (a trade loses credit by the summed severity of its breaches, none left at 6); risk discipline (stop recorded, risk within plan, stop not moved); and session limits (days without a daily-loss, trade-cap, loss-streak or post-loss re-entry breach). The weights are product judgements, shown on the Behaviour page with each component’s value and the weekly trend.
            </p>
            <div className="mt-3 rounded-lg border border-warn-line bg-warn-soft p-3 text-[10px] leading-5 text-warn">
              A high score is not proof of profitability. A trader can follow every rule and still lose money. The score measures plan adherence only.
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <BrainCircuit className="h-4 w-4 text-rust-600" />
              <h3 className="font-display text-lg font-semibold tracking-[-0.02em]">The assistant</h3>
            </div>
            <p className="mt-3 text-[11px] leading-5 text-ink-500">
              The “AI assistant” routes a question by keyword to one of twelve fixed analysis functions. Each function filters the local journal, aggregates net P&amp;L and shows its method. There is no language model, embedding, external API or generated text beyond templates.
            </p>
            <div className="mt-3 border-t border-paper-line">
              <KeyValue label="Price forecasting" value="Not supported" />
              <KeyValue label="Stock recommendations" value="Not supported" />
              <KeyValue label="Open-ended chat" value="Not supported" />
              <KeyValue label="Network calls" value="None" />
            </div>
            <p className="mt-3 text-[10px] leading-5 text-ink-500">
              Calling it “AI” is a product convention for an automated analyst. The limitation is disclosed in the assistant and on the landing page rather than hidden behind a chat metaphor.
            </p>
          </Card>
        </div>
      </div>

      <Card className="p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-rust-600" />
          <div>
            <div className="label">Definitions</div>
            <h3 className="font-display text-lg font-semibold tracking-[-0.02em]">How the headline metrics are calculated</h3>
          </div>
        </div>
        <div className="mt-4 grid gap-x-8 gap-y-3 md:grid-cols-2">
          {[
            { k: 'Net P&L', v: 'Σ (gross P&L − charges). Charges are reported by the import file, entered by you, or calculated from the versioned NSE schedule below.' },
            { k: 'Expectancy', v: 'Net P&L ÷ number of trades. A per-trade rupee average, not an expected return on capital.' },
            { k: 'Profit factor', v: 'Σ net wins ÷ |Σ net losses|. Shown as ∞ when there are wins but no losses and N/A when there are no trades; never a fake number.' },
            { k: 'Max drawdown', v: 'Largest peak-to-trough fall of realised equity (starting capital + cumulative net P&L), in ₹ and as % of the peak. Excludes unrealised and intraday moves.' },
            { k: 'Win rate', v: 'Trades with net P&L > 0 ÷ all trades. Break-even trades count as non-wins.' },
            { k: 'R multiple', v: '(net P&L) ÷ planned risk. When no stop is recorded, planned risk is estimated — treat the R with caution.' },
            { k: 'Clean-trade rate', v: 'Trades with zero detected rule breaches ÷ all trades. A clean trade can still lose money.' },
            { k: 'Breach P&L', v: 'Net P&L of every trade with at least one breach. One trade can appear in several rule rows, so rule totals are not additive.' },
            { k: 'Rolling windows', v: '30/60/90-day windows end on the last trade date in the journal, not on today. This keeps imported historical journals meaningful.' },
            { k: 'Week', v: 'Monday 00:00 to Sunday 23:59 in the browser’s local timezone. Partial weeks are shown as partial.' },
          ].map((x) => (
            <div key={x.k} className="border-b border-paper-line/60 py-2.5 last:border-0">
              <div className="text-[11px] font-semibold text-ink-800">{x.k}</div>
              <p className="mt-0.5 text-[10px] leading-5 text-ink-500">{x.v}</p>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-rust-600" />
            <h3 className="font-display text-lg font-semibold tracking-[-0.02em]">Known limitations</h3>
          </div>
          <div className="mt-2">
            <Disclosure summary="The counterfactual problem">
              Saying a breach “cost” ₹18,420 does not mean removing it would have recovered that amount. The breached trades may differ in setup, size, volatility and market regime. Viraam reports the P&amp;L of breached trades and the gap versus clean trades; it does not simulate an alternate history.
            </Disclosure>
            <Disclosure summary="Small samples and multiple comparisons">
              Nine rules, six setups, seven emotions, hours and weekdays create many ways to find a pattern. The more slices you inspect, the more likely a spurious “insight” appears. The interface shows counts and caveats, but it cannot correct for this statistically.
            </Disclosure>
            <Disclosure summary="Self-reported data">
              Emotion, setup and stop movement are entered by the trader, sometimes after the outcome. They can be incomplete or revised. Imported broker rows do not contain them at all; the importer sets neutral defaults and labels the source.
            </Disclosure>
            <Disclosure summary="Costs and R multiples">
              Statutory components follow the NSE schedule as listed on zerodha.com/charges on 28 Nov 2026 (2026 rates, used for trades from 1 Apr 2026; earlier trades use the Oct-2024 schedule, which is marked unverified). Brokerage uses Zerodha’s rates; other brokers differ. DP charges, IPFT and call-and-trade fees are not modelled. Reconcile with the contract note.
            </Disclosure>
            <Disclosure summary="Execution import and FIFO">
              Fills are matched FIFO per instrument in both directions. A round trip runs from flat to flat, so scale-ins and partial fills aggregate, and a fill that crosses zero is split into a close and a new opposite position. Open positions are reported, not imported. Equity without a product code is classified as intraday when it opens and closes the same day. Corporate actions are not adjusted.
            </Disclosure>
            <Disclosure summary="Anomaly model (Isolation Forest)">
              Unsupervised, trained per journal in the browser on nine pre-trade features with a chronological 60/20/20 split and train-only robust scaling. The threshold is the 90th percentile of training scores. No labels exist, so no accuracy is claimed; seed stability, flagged rates per split, permutation sensitivity and an injected-anomaly test are reported instead. See docs/ML_EVALUATION.md.
            </Disclosure>
            <Disclosure summary="What is synthetic">
              The 90-day demo is generated deterministically from a seeded sequence. It is labelled “synthetic” in the shell, on the landing page and on this page. It is not a real trader’s record, a testimonial or a performance claim.
            </Disclosure>
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-rust-600" />
            <h3 className="font-display text-lg font-semibold tracking-[-0.02em]">Sources behind the problem</h3>
          </div>
          <p className="mt-2 text-[11px] leading-5 text-ink-500">
            The product thesis rests on published SEBI studies and public trader discussions. Market-sizing assumptions and competitor pricing are documented in the research pack, with access dates.
          </p>
          <div className="mt-4 space-y-3">
            {[
              { t: 'SEBI — Profitability of individual traders in equity derivatives, FY25–FY26', u: 'https://www.sebi.gov.in/reports-and-statistics/research/aug-2026/study-profitability-of-individual-traders-in-the-equity-derivatives-segment-fy25-fy26-_103835.html', d: 'Published 20 Aug 2026 · verified 28 Nov 2026' },
              { t: 'SEBI — Trading behaviour of individual traders in equity derivatives, FY25–FY26', u: 'https://www.sebi.gov.in/reports-and-statistics/research/aug-2026/study-trading-behaviour-of-individual-traders-in-the-equity-derivatives-segment-fy25-fy26-_103836.html', d: 'Published 20 Aug 2026 · verified 28 Nov 2026' },
              { t: 'Zerodha — brokerage, charges and taxes (statutory rates used by the charges engine)', u: 'https://zerodha.com/charges/', d: 'Read 28 Nov 2026' },
              { t: 'NSE — Registered investor population and active client data', u: 'https://www.nseindia.com/', d: 'Accessed 27 Nov 2026; figures as reported in research pack' },
            ].map((s) => (
              <a key={s.u} href={s.u} target="_blank" rel="noreferrer" className="group block rounded-xl border border-paper-line bg-paper-soft/50 p-3 transition hover:border-rust-300">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[10px] font-semibold leading-5 text-ink-800 group-hover:text-rust-700">{s.t}</span>
                  <ExternalLink className="h-3 w-3 shrink-0 text-ink-400" />
                </div>
                <div className="mt-1 text-[9px] text-ink-500">{s.d}</div>
              </a>
            ))}
          </div>
          <p className="mt-3 text-[9px] leading-4 text-ink-400">
            Links open the publisher’s page. Viraam is not affiliated with SEBI, NSE or any broker. Rules and analysis are not regulatory guidance.
          </p>
        </Card>
      </div>

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2">
              <Badge tone="rust">Honest status</Badge>
              <span className="text-[9px] uppercase tracking-[0.1em] text-ink-500">v2.0 · 28 Nov 2026</span>
            </div>
            <h3 className="mt-3 font-display text-xl font-semibold tracking-[-0.025em]">What has not been validated yet</h3>
            <p className="mt-2 text-[11px] leading-6 text-ink-500">
              The discipline score weights, the anomaly-model threshold, the ₹299 price, the market-size model and any behavioural lift are hypotheses. No user study, A/B test or willingness-to-pay interview has been run for this assignment. The prototype demonstrates the loop; it does not prove that the loop changes behaviour or returns.
            </p>
          </div>
          <Link to="/app/import" className="btn-primary !py-2 text-xs">
            Test it with a CSV <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </Card>
    </div>
  );
}

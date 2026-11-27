import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  Database,
  Lock,
  MessageSquareText,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { AssistantAnswer } from '../lib/assistant';
import { SUGGESTED_QUESTIONS, answerQuestion } from '../lib/assistant';
import { useAnalytics } from '../hooks/useAnalytics';
import { useStore } from '../store/useStore';
import { dateShort, money, pct } from '../lib/format';
import { Badge, Card, EmptyState } from '../components/ui';

interface Message {
  id: number;
  role: 'user' | 'assistant';
  question?: string;
  answer: AssistantAnswer;
  at: string;
}

function now(): string {
  return new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function AnswerBlock({ answer, onFollowUp }: { answer: AssistantAnswer; onFollowUp?: (q: string) => void }) {
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="font-display text-[19px] font-semibold leading-tight tracking-[-0.025em] text-ink-900">{answer.title}</h3>
        {answer.basis && <Badge tone={answer.basis === 'model' ? 'teal' : answer.basis === 'scenario' ? 'warn' : 'neutral'}>{answer.basis}</Badge>}
      </div>
      <div className="mt-2.5 space-y-2.5">
        {answer.paragraphs.map((p, i) => (
          <p key={i} className="text-[13px] leading-[1.75] text-ink-600">{p}</p>
        ))}
      </div>
      {answer.bullets.length > 0 && (
        <ul className="mt-3 space-y-1.5 rounded-xl bg-paper-soft px-4 py-3">
          {answer.bullets.map((b) => (
            <li key={b} className="flex items-start gap-2 text-[11px] leading-5 text-ink-600">
              <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-rust-500" />
              {b}
            </li>
          ))}
        </ul>
      )}
      {answer.evidence.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {answer.evidence.map((e) => (
            <span key={e.label} className="inline-flex items-center gap-1.5 rounded-full border border-paper-line bg-paper-soft px-2.5 py-1 text-[9px] text-ink-500">
              <span className="font-semibold text-ink-700">{e.label}</span>
              <span className="mono text-ink-600">{e.value}</span>
            </span>
          ))}
        </div>
      )}
      {answer.citations && answer.citations.length > 0 && (
        <div className="mt-3">
          <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-500">Cited trades</div>
          <div className="flex flex-wrap gap-1.5">
            {answer.citations.map((id) => (
              <Link key={id} to={`/app/replay?trade=${encodeURIComponent(id)}`} className="mono rounded-md border border-paper-line px-1.5 py-0.5 text-[10px] text-ink-600 hover:border-rust-400 hover:text-rust-600">
                {id}
              </Link>
            ))}
          </div>
        </div>
      )}
      {answer.method.length > 0 && (
        <details className="group mt-3 border-t border-paper-line/70 pt-2.5">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 text-[10px] font-semibold text-ink-500 hover:text-ink-800">
            <Sparkles className="h-3 w-3" /> How this answer was generated
          </summary>
          <ol className="mt-2 space-y-1">
            {answer.method.map((m, i) => (
              <li key={m} className="flex gap-2 text-[10px] leading-5 text-ink-500">
                <span className="mono text-ink-400">{i + 1}.</span>
                {m}
              </li>
            ))}
          </ol>
        </details>
      )}
      {answer.followUps.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {answer.followUps.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => onFollowUp?.(f)}
              className="rounded-full border border-paper-line bg-paper-soft px-2.5 py-1 text-[9px] text-ink-500 transition hover:border-rust-300 hover:text-rust-700"
            >
              {f}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Assistant() {
  const { analytics, rules } = useAnalytics();
  const profile = useStore((s) => s.profile);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>(() => [
    {
      id: 1,
      role: 'assistant',
      answer: answerQuestion('hello', analytics, rules),
      at: now(),
    },
  ]);
  const [nextId, setNextId] = useState(2);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages]);

  const send = (text?: string) => {
    const question = (text ?? input).trim();
    if (!question) return;
    const answer = answerQuestion(question, analytics, rules);
    setMessages((m) => [
      ...m,
      { id: nextId, role: 'user', question, answer, at: now() },
      { id: nextId + 1, role: 'assistant', answer, at: now() },
    ]);
    setNextId((n) => n + 2);
    setInput('');
    window.setTimeout(() => inputRef.current?.focus(), 30);
  };

  if (analytics.all.length === 0) {
    return (
      <EmptyState
        icon={Bot}
        title="The assistant needs trades"
        body="It reads your local journal — not the web. Load the demo or import a CSV, then ask why the month is red."
        action={<Link to="/app/import" className="btn-rust">Import trades</Link>}
      />
    );
  }

  const s = analytics.summary;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="label">Explainable by construction</div>
          <h2 className="mt-2 font-display text-2xl font-semibold tracking-[-0.035em] sm:text-[28px]">Ask your own journal a hard question.</h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-ink-500">
            This is a deterministic analyst, not a language model. Every answer is produced by a fixed filter and aggregation over your trades — and it shows the working.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="teal"><Lock className="h-3 w-3" /> On-device</Badge>
          <Badge tone="neutral">No API</Badge>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_290px]">
        <Card className="flex min-h-[620px] flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-paper-line px-4 py-3 sm:px-5">
            <div className="flex items-center gap-2.5">
              <span className="relative grid h-8 w-8 place-items-center rounded-full bg-ink-900 text-paper-soft">
                <Bot className="h-4 w-4" />
                <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-paper-card bg-teal-500" />
              </span>
              <div>
                <div className="text-xs font-semibold text-ink-900">Viraam analyst</div>
                <div className="text-[9px] text-ink-500">Rules-based · {s.totalTrades} trades in scope</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setMessages([{ id: 1, role: 'assistant', answer: answerQuestion('hello', analytics, rules), at: now() }]);
                setNextId(2);
              }}
              className="btn-quiet !px-2 !py-1.5 text-[10px]"
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto px-4 py-5 scroll-thin sm:px-6" aria-live="polite">
            {messages.map((m) =>
              m.role === 'user' ? (
                <div key={m.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-br-md bg-ink-900 px-4 py-2.5 text-[12px] leading-5 text-paper-soft">
                    {m.question}
                    <div className="mt-1 text-right text-[8px] text-paper-soft/35">{m.at}</div>
                  </div>
                </div>
              ) : (
                <div key={m.id} className="flex gap-3">
                  <span className="mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full border border-paper-line bg-paper-soft text-ink-600">
                    <Sparkles className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md border border-paper-line bg-paper-card px-4 py-4 shadow-sm sm:px-5">
                    <AnswerBlock answer={m.answer} onFollowUp={send} />
                    <div className="mt-2 text-[8px] text-ink-400">{m.at} · generated locally</div>
                  </div>
                </div>
              ),
            )}
            <div ref={endRef} />
          </div>

          <div className="border-t border-paper-line bg-paper-soft/50 px-3 py-3 sm:px-4">
            <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1 no-scrollbar" aria-label="Suggested questions">
              {SUGGESTED_QUESTIONS.slice(0, 5).map((q) => (
                <button key={q} type="button" onClick={() => send(q)} className="shrink-0 rounded-full border border-paper-line bg-paper-card px-3 py-1.5 text-[10px] font-medium text-ink-600 transition hover:border-rust-300 hover:text-rust-700">
                  {q}
                </button>
              ))}
            </div>
            <form
              className="flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
            >
              <label className="sr-only" htmlFor="assistant-input">Ask about your trades</label>
              <input
                id="assistant-input"
                ref={inputRef}
                className="input !rounded-full !py-3"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask why the month is red, what costs you money, or what to fix…"
                autoComplete="off"
              />
              <button type="submit" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-rust-500 text-on-accent transition hover:bg-rust-600 disabled:opacity-40" disabled={!input.trim()} aria-label="Send question">
                <Send className="h-4 w-4" />
              </button>
            </form>
            <p className="mt-2 px-1 text-[8.5px] leading-4 text-ink-500">
              Reads only the journal in this browser. No price prediction, no stock recommendation, no data sent to a model provider.
            </p>
          </div>
        </Card>

        <div className="space-y-3">
          <Card className="p-4">
            <div className="label">Data in scope</div>
            <div className="mt-3 space-y-2.5">
              {[
                { l: 'Trades', v: `${s.totalTrades}` },
                { l: 'Window', v: `${dateShort(analytics.all[0].day)} – ${dateShort(analytics.latestDate)}` },
                { l: 'Net after costs', v: money(s.net) },
                { l: 'Discipline score', v: `${s.disciplineScore}/100` },
                { l: 'Clean trades', v: pct(s.compliantRate) },
              ].map((x) => (
                <div key={x.l} className="flex items-center justify-between gap-3 text-[10px]">
                  <span className="text-ink-500">{x.l}</span>
                  <span className="mono font-semibold text-ink-800">{x.v}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 border-t border-paper-line pt-3 text-[9px] leading-4 text-ink-500">
              Profile: {profile.name} · {profile.market} · {profile.experience}
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center gap-2">
              <MessageSquareText className="h-4 w-4 text-rust-600" />
              <div className="text-xs font-semibold text-ink-900">What it can answer</div>
            </div>
            <ul className="mt-3 space-y-1.5 text-[10px] leading-5 text-ink-500">
              {['Which rule correlates with losses', 'Best and worst setup by net P&L', 'Cost drag and average win/loss', 'Sizing against your cap', 'Overtrading and stop movement', 'Last 7 active days', 'One focus for next week'].map((x) => (
                <li key={x} className="flex items-start gap-1.5"><span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-ink-300" />{x}</li>
              ))}
            </ul>
          </Card>

          <div className="rounded-2xl border border-rust-200/70 bg-rust-50/50 p-4">
            <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-rust-700">
              <ShieldCheck className="h-3.5 w-3.5" /> Hard limits
            </div>
            <p className="mt-2 text-[10px] leading-[1.65] text-rust-800">
              It will not forecast a price, recommend a stock, size a live order or claim a counterfactual return. Small samples are flagged, not smoothed over.
            </p>
          </div>

          <div className="rounded-2xl border border-paper-line bg-paper-card p-4">
            <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-500">
              <Database className="h-3.5 w-3.5" /> Want to test it?
            </div>
            <p className="mt-2 text-[10px] leading-5 text-ink-500">Break a rule in the risk checker, then ask what it would cost. The answer uses your edited context.</p>
            <Link to="/app/risk-check" className="mt-3 inline-flex items-center gap-1 text-[10px] font-semibold text-rust-700 hover:text-rust-800">
              Open risk check <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 rounded-xl border border-paper-line bg-paper-soft px-4 py-3 text-[10px] text-ink-500">
        <span className="flex items-center gap-1.5"><Lock className="h-3 w-3" /> Chat lives in memory only and is cleared on refresh.</span>
        <span className="hidden sm:block">Not investment advice · no generative model</span>
      </div>
    </div>
  );
}

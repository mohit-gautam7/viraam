import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Database, ShieldCheck } from 'lucide-react';
import { DEFAULT_PROFILE, DEFAULT_RULES, type Profile, type Rules } from '../lib/types';
import { useStore } from '../store/useStore';
import { Field, Modal, Progress } from './ui';
import { money } from '../lib/format';

export function Onboarding() {
  const onboarded = useStore((s) => s.onboarded);
  const completeOnboarding = useStore((s) => s.completeOnboarding);
  const [step, setStep] = useState(1);
  const [name, setName] = useState(DEFAULT_PROFILE.name);
  const [experience, setExperience] = useState<Profile['experience']>(DEFAULT_PROFILE.experience);
  const [market, setMarket] = useState<Profile['market']>(DEFAULT_PROFILE.market);
  const [capital, setCapital] = useState(String(DEFAULT_RULES.capital));
  const [risk, setRisk] = useState(String(DEFAULT_RULES.riskPerTradePct));
  const [daily, setDaily] = useState(String(DEFAULT_RULES.dailyLossLimitPct));
  const [maxTrades, setMaxTrades] = useState(String(DEFAULT_RULES.maxTradesPerDay));
  const [withDemo, setWithDemo] = useState(true);

  const rules = useMemo<Rules>(
    () => ({
      ...DEFAULT_RULES,
      capital: Math.max(10000, Number(capital) || DEFAULT_RULES.capital),
      riskPerTradePct: Math.max(0.1, Math.min(10, Number(risk) || 1)),
      dailyLossLimitPct: Math.max(0.5, Math.min(20, Number(daily) || 2)),
      maxTradesPerDay: Math.max(1, Math.min(20, Number(maxTrades) || 3)),
    }),
    [capital, risk, daily, maxTrades],
  );

  const finish = () => {
    completeOnboarding(
      { name: name.trim() || 'Trader', experience, market },
      rules,
      withDemo,
    );
  };

  const canContinue = step < 3 || name.trim().length > 0;

  return (
    <Modal
      open={!onboarded}
      onOpenChange={() => undefined}
      title={step === 1 ? 'Start with the decision, not the P&L' : step === 2 ? 'Set your risk guardrails' : 'Choose how to begin'}
      description={
        step === 1
          ? 'Viraam looks for the gap between your rules and your trades. It takes about a minute to set up.'
          : step === 2
            ? 'These are your personal limits, not recommendations. You can change them later.'
            : 'Everything stays in this browser. No account, broker login or payment is needed.'
      }
      className="max-w-xl"
    >
      <div className="mb-6">
        <Progress value={(step / 3) * 100} tone="teal" />
        <div className="mt-2 flex justify-between text-[10px] font-medium text-ink-500">
          <span>Profile</span>
          <span>Guardrails</span>
          <span>Data</span>
        </div>
      </div>

      {step === 1 && (
        <div className="space-y-4">
          <Field label="What should we call you?" hint="Local only">
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your first name" autoFocus />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Experience">
              <select className="select" value={experience} onChange={(e) => setExperience(e.target.value as Profile['experience'])}>
                <option>New</option>
                <option>1–3 years</option>
                <option>3+ years</option>
              </select>
            </Field>
            <Field label="Primary market">
              <select className="select" value={market} onChange={(e) => setMarket(e.target.value as Profile['market'])}>
                <option>F&amp;O</option>
                <option>Equity intraday</option>
                <option>Mix</option>
              </select>
            </Field>
          </div>
          <div className="rounded-xl bg-paper-soft p-4 text-xs leading-5 text-ink-500">
            <span className="font-semibold text-ink-700">No login required.</span> Your journal is stored in localStorage on this device. Clearing browser data deletes it.
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Trading capital" hint="₹">
              <input className="input mono" type="number" min="10000" step="10000" value={capital} onChange={(e) => setCapital(e.target.value)} />
            </Field>
            <Field label="Risk per trade" hint="% of capital">
              <input className="input mono" type="number" min="0.1" max="10" step="0.1" value={risk} onChange={(e) => setRisk(e.target.value)} />
            </Field>
            <Field label="Daily loss limit" hint="% of capital">
              <input className="input mono" type="number" min="0.5" max="20" step="0.5" value={daily} onChange={(e) => setDaily(e.target.value)} />
            </Field>
            <Field label="Max trades / day">
              <input className="input mono" type="number" min="1" max="20" value={maxTrades} onChange={(e) => setMaxTrades(e.target.value)} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-paper-line bg-paper-soft p-4">
            <div>
              <div className="label">Rupee risk / trade</div>
              <div className="mono mt-1 text-sm font-semibold text-ink-900">{money((rules.capital * rules.riskPerTradePct) / 100)}</div>
            </div>
            <div>
              <div className="label">Daily stop</div>
              <div className="mono mt-1 text-sm font-semibold text-ink-900">{money((rules.capital * rules.dailyLossLimitPct) / 100)}</div>
            </div>
          </div>
          <p className="text-[11px] leading-5 text-ink-500">
            A common starting point is 0.5–1% risk per trade and a 2–3% daily stop. Viraam does not place or block orders; it checks your plan before you enter.
          </p>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setWithDemo(true)}
            className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left transition ${withDemo ? 'border-teal-500 bg-teal-50' : 'border-paper-line hover:border-ink-300'}`}
          >
            <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${withDemo ? 'bg-teal-500 text-on-accent' : 'bg-paper-deep text-ink-500'}`}>
              <Database className="h-4 w-4" />
            </span>
            <span>
              <span className="block text-sm font-semibold text-ink-900">Explore with a 90-day demo</span>
              <span className="mt-0.5 block text-xs leading-5 text-ink-500">A synthetic NSE-style journal with realistic rule breaks. Best for seeing the product in one click.</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => setWithDemo(false)}
            className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left transition ${!withDemo ? 'border-teal-500 bg-teal-50' : 'border-paper-line hover:border-ink-300'}`}
          >
            <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${!withDemo ? 'bg-teal-500 text-on-accent' : 'bg-paper-deep text-ink-500'}`}>
              <ShieldCheck className="h-4 w-4" />
            </span>
            <span>
              <span className="block text-sm font-semibold text-ink-900">Start with my own data</span>
              <span className="mt-0.5 block text-xs leading-5 text-ink-500">Begin empty, then import a CSV or add a trade. You can load the demo later from Settings.</span>
            </span>
          </button>
          <div className="flex items-start gap-2 rounded-lg bg-paper-soft p-3 text-[11px] leading-5 text-ink-500">
            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600" />
            <span>Demo trades are generated deterministically and labelled “synthetic” everywhere. They are not real trades or user testimonials.</span>
          </div>
        </div>
      )}

      <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
        <button type="button" className="btn-quiet" onClick={() => setStep((s) => Math.max(1, s - 1))} disabled={step === 1}>
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        {step < 3 ? (
          <button type="button" className="btn-primary" onClick={() => setStep((s) => s + 1)} disabled={!canContinue}>
            Continue <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <button type="button" className="btn-rust" onClick={finish}>
            Enter Viraam <ArrowRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </Modal>
  );
}

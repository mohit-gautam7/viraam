// "Viraam" means pause. This is the in-the-moment intervention: a self-imposed cooling-off
// timer with a short reflection checklist. It cannot block a broker order (VIRAAM has no
// broker access); it makes the pause visible, timed and recorded so the habit can be measured.
import * as Dialog from '@radix-ui/react-dialog';
import { Hourglass, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { cn } from '../lib/cn';
import { useStore } from '../store/useStore';

const REFLECT = [
  'Is this trade in my written plan, or a reaction to the last one?',
  'Would I take the same size if the last trade had been a winner?',
  'If the stop is hit, can I accept the loss without trading again today?',
];

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active]);
  return now;
}

const fmt = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

/** Button + dialog to start a pause. Hidden while one is running. */
export function StartPauseButton({ reason = 'Manual pause', className, label = 'Take a pause' }: { reason?: string; className?: string; label?: string }) {
  const startPause = useStore((s) => s.startPause);
  const active = useStore((s) => s.pause);
  const [open, setOpen] = useState(false);
  const [minutes, setMinutes] = useState(10);
  if (active) return null;
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button type="button" className={cn('btn-ghost !py-2 text-xs', className)}>
          <Hourglass className="h-3.5 w-3.5" /> {label}
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-night/60 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[61] w-[calc(100vw-24px)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-paper-line bg-paper-card p-6 shadow-lift focus:outline-none">
          <Dialog.Title className="font-display text-xl font-semibold text-ink-900">Pause before the next trade</Dialog.Title>
          <Dialog.Description className="mt-1.5 text-sm leading-6 text-ink-500">
            A timed cooling-off period you set for yourself. VIRAAM cannot block your broker; it keeps the pause visible and records whether you kept it.
          </Dialog.Description>
          <div className="mt-4 grid grid-cols-4 gap-2" role="group" aria-label="Pause length">
            {[5, 10, 20, 30].map((m) => (
              <button key={m} type="button" aria-pressed={minutes === m} onClick={() => setMinutes(m)} className={cn('rounded-xl border py-3 text-sm font-semibold transition', minutes === m ? 'border-rust-400 bg-rust-50 text-rust-700' : 'border-paper-line text-ink-700 hover:border-ink-500')}>
                {m} min
              </button>
            ))}
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <Dialog.Close className="btn-quiet text-xs">Cancel</Dialog.Close>
            <button
              type="button"
              className="btn-rust text-xs"
              onClick={() => {
                startPause(minutes, reason);
                setOpen(false);
              }}
            >
              Start {minutes}-minute pause
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Global banner + reflection dialog while a pause is running. */
export function PauseBanner() {
  const pause = useStore((s) => s.pause);
  const endPause = useStore((s) => s.endPause);
  const log = useStore((s) => s.pauseLog);
  const reducedMotion = useStore((s) => s.reducedMotion);
  const now = useNow(Boolean(pause));
  const [openFor, setOpenFor] = useState<string | null>(null);
  const [checked, setChecked] = useState<number[]>([]);
  if (!pause) return null;
  const left = new Date(pause.until).getTime() - now;
  const done = left <= 0;
  // The dialog opens once per pause (keyed by start time) and can be minimised to the banner.
  const open = openFor !== `closed:${pause.startedAt}`;
  const setOpen = (o: boolean) => setOpenFor(o ? null : `closed:${pause.startedAt}`);
  const finish = (early: boolean) => {
    setChecked([]);
    endPause(early);
  };
  const progress = 1 - Math.max(0, left) / (pause.minutes * 60000);

  return (
    <>
      <div className={cn('flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2 text-[12px] sm:px-6 lg:px-8', done ? 'border-gain/30 bg-gain-soft text-gain' : 'border-warn-line bg-warn-soft text-warn')} role="status">
        <span className="flex items-center gap-2">
          <Hourglass className={cn('h-3.5 w-3.5', !done && !reducedMotion && 'animate-pulseSoft')} />
          {done ? (
            'Pause complete. Decide with the checklist, not the last trade.'
          ) : (
            <>
              Pause running · <span className="mono font-semibold">{fmt(left)}</span> left · {pause.reason}
            </>
          )}
        </span>
        <span className="flex gap-3">
          <button type="button" className="font-semibold underline underline-offset-2" onClick={() => setOpen(true)}>Open</button>
          <button type="button" className="font-semibold underline underline-offset-2" onClick={() => finish(!done)}>{done ? 'Finish' : 'End early'}</button>
        </span>
      </div>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[60] bg-night/70 backdrop-blur-sm" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-[61] max-h-[92vh] w-[calc(100vw-24px)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-paper-line bg-paper-card p-6 text-center shadow-lift focus:outline-none">
            <Dialog.Close className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full text-ink-500 hover:bg-paper-deep" aria-label="Minimise">
              <X className="h-4 w-4" />
            </Dialog.Close>
            <Dialog.Title className="font-display text-xl font-semibold text-ink-900">{done ? 'Pause complete' : 'Breathe. The market will still be there.'}</Dialog.Title>
            <Dialog.Description className="sr-only">Cooling-off timer with a reflection checklist.</Dialog.Description>
            <div className="relative mx-auto mt-5 grid h-40 w-40 place-items-center">
              <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden="true">
                <circle cx="50" cy="50" r="44" fill="none" stroke="rgb(var(--paper-deep))" strokeWidth="6" />
                <circle cx="50" cy="50" r="44" fill="none" stroke="rgb(var(--rust-500))" strokeWidth="6" strokeLinecap="round" strokeDasharray={276.5} strokeDashoffset={276.5 * (1 - progress)} style={{ transition: 'stroke-dashoffset 1s linear' }} />
              </svg>
              <span className={cn('absolute h-20 w-20 rounded-full bg-rust-500/15', !reducedMotion && !done && 'animate-breathe')} aria-hidden="true" />
              <span className="mono relative text-3xl font-semibold text-ink-900">{fmt(left)}</span>
            </div>
            {!reducedMotion && !done && <p className="mt-2 text-xs text-ink-500">Breathe in as the circle grows, out as it shrinks.</p>}
            <ul className="mt-5 space-y-2 text-left">
              {REFLECT.map((q, i) => (
                <li key={q}>
                  <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-paper-line p-3 text-[13px] text-ink-700 hover:border-ink-500">
                    <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[rgb(var(--rust-500))]" checked={checked.includes(i)} onChange={(e) => setChecked((c) => (e.target.checked ? [...c, i] : c.filter((x) => x !== i)))} />
                    {q}
                  </label>
                </li>
              ))}
            </ul>
            <div className="mt-5 flex justify-center gap-2">
              {done ? (
                <button type="button" className="btn-rust text-xs" onClick={() => finish(false)}>Finish pause</button>
              ) : (
                <>
                  <Dialog.Close className="btn-ghost text-xs">Keep pausing</Dialog.Close>
                  <button type="button" className="btn-quiet text-xs text-loss" onClick={() => finish(true)}>End early</button>
                </>
              )}
            </div>
            {log.length > 0 && (
              <p className="mt-4 text-[11px] text-ink-500">
                Your record: kept {log.filter((l) => !l.endedEarly).length} of {log.length} pauses.
              </p>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

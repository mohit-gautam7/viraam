import * as Dialog from '@radix-ui/react-dialog';
import * as Tooltip from '@radix-ui/react-tooltip';
import { X, Info, ArrowUpRight, ChevronRight, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../lib/cn';
import { money, pct } from '../lib/format';

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('card', className)}>{children}</div>;
}

export function SectionTitle({
  eyebrow,
  title,
  body,
  action,
}: {
  eyebrow?: string;
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <div className="label mb-2">{eyebrow}</div>}
        <h2 className="h2">{title}</h2>
        {body && <p className="mt-2 max-w-2xl text-sm leading-6 text-ink-600">{body}</p>}
      </div>
      {action}
    </div>
  );
}

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode;
  tone?: 'neutral' | 'gain' | 'loss' | 'warn' | 'rust' | 'teal' | 'dark';
  className?: string;
}) {
  const tones = {
    neutral: 'border-paper-line bg-paper-soft text-ink-600',
    gain: 'border-gain/20 bg-gain-soft text-gain',
    loss: 'border-loss/20 bg-loss-soft text-loss',
    warn: 'border-warn-line bg-warn-soft text-warn',
    rust: 'border-rust-200 bg-rust-50 text-rust-700',
    teal: 'border-teal-200 bg-teal-50 text-teal-700',
    dark: 'border-ink-700 bg-ink-900 text-paper-soft',
  };
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.07em]', tones[tone], className)}>
      {children}
    </span>
  );
}

export function Money({ value, className, signed = false }: { value: number; className?: string; signed?: boolean }) {
  const text = signed && value > 0 ? `+${money(value)}` : money(value);
  return <span className={cn('mono', value > 0 ? 'text-gain' : value < 0 ? 'text-loss' : 'text-ink-500', className)}>{text}</span>;
}

export function Stat({
  label,
  value,
  sub,
  tone,
  icon: Icon,
  hint,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: 'gain' | 'loss' | 'neutral';
  icon?: LucideIcon;
  hint?: string;
}) {
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="label">{label}</div>
        {Icon && (
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-paper-deep/70 text-ink-500">
            <Icon className="h-3.5 w-3.5" strokeWidth={1.8} />
          </span>
        )}
      </div>
      <div className={cn('stat-value mt-3', tone === 'gain' && 'text-gain', tone === 'loss' && 'text-loss')}>{value}</div>
      {sub && <div className="mt-2 text-xs text-ink-500">{sub}</div>}
      {hint && <div className="mt-2 text-[11px] leading-4 text-ink-500/80">{hint}</div>}
    </div>
  );
}

export function Progress({ value, tone = 'rust', className }: { value: number; tone?: 'rust' | 'teal' | 'gain' | 'loss'; className?: string }) {
  const colors = { rust: 'bg-rust-500', teal: 'bg-teal-500', gain: 'bg-gain', loss: 'bg-loss' };
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-paper-deep', className)}>
      <div className={cn('h-full rounded-full transition-all duration-500', colors[tone])} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn('block', className)}>
      <span className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="text-xs font-semibold text-ink-700">{label}</span>
        {hint && <span className="text-[10px] text-ink-500">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
  trigger,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
  trigger?: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>}
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink-950/55 backdrop-blur-[2px] data-[state=open]:animate-fade" />
        <Dialog.Content
          className={cn(
            'fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[calc(100vw-24px)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-paper-line bg-paper-card p-6 shadow-lift focus:outline-none sm:p-7',
            className,
          )}
        >
          <div className="mb-4 pr-8">
            <Dialog.Title className="font-display text-xl font-semibold tracking-[-0.02em] text-ink-900">{title}</Dialog.Title>
            {description && <Dialog.Description className="mt-1.5 text-sm leading-6 text-ink-500">{description}</Dialog.Description>}
          </div>
          {children}
          <Dialog.Close
            className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full text-ink-500 transition hover:bg-paper-deep hover:text-ink-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-rust-300"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function InfoTip({ text }: { text: string }) {
  return (
    <Tooltip.Provider delayDuration={150}>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          <button type="button" className="inline-grid h-4 w-4 place-items-center rounded-full text-ink-400 hover:text-ink-700" aria-label="More information">
            <Info className="h-3.5 w-3.5" />
          </button>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content
            sideOffset={6}
            className="z-[60] max-w-[250px] rounded-lg bg-ink-900 px-3 py-2 text-[11px] leading-5 text-paper-soft shadow-lift"
          >
            {text}
            <Tooltip.Arrow className="fill-ink-900" />
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  size = 'sm',
}: {
  value: T;
  onChange: (v: T) => void;
  options: Array<{ value: T; label: string }>;
  size?: 'sm' | 'md';
}) {
  return (
    <div className="inline-flex rounded-full border border-paper-line bg-paper-soft p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cn(
            'rounded-full font-semibold transition',
            size === 'sm' ? 'px-3 py-1.5 text-[11px]' : 'px-4 py-2 text-xs',
            value === o.value ? 'bg-ink-900 text-paper-soft shadow-sm' : 'text-ink-500 hover:text-ink-900',
          )}
          aria-pressed={value === o.value}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
}: {
  icon: LucideIcon;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="card grid place-items-center px-6 py-16 text-center">
      <span className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-paper-deep text-ink-500">
        <Icon className="h-6 w-6" strokeWidth={1.6} />
      </span>
      <h3 className="h3">{title}</h3>
      <p className="mt-2 max-w-md text-sm leading-6 text-ink-500">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ScoreRing({ score, size = 128 }: { score: number; size?: number }) {
  const stroke = 9;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.max(0, Math.min(100, score)) / 100) * circumference;
  const color = score >= 75 ? 'rgb(var(--gain))' : score >= 50 ? 'rgb(var(--gold))' : 'rgb(var(--loss))';
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} stroke="rgb(var(--paper-deep))" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 700ms cubic-bezier(.2,.7,.2,1)' }}
        />
      </svg>
      <div className="absolute text-center">
        <div className="font-display text-[30px] font-semibold leading-none tracking-[-0.04em]" style={{ color }}>
          {score}
        </div>
        <div className="mt-1 text-[9px] font-semibold uppercase tracking-[0.12em] text-ink-500">out of 100</div>
      </div>
    </div>
  );
}

export function Disclosure({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="group border-t border-paper-line py-3">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium text-ink-700 transition hover:text-ink-900">
        {summary}
        <ChevronRight className="h-4 w-4 shrink-0 text-ink-400 transition group-open:rotate-90" />
      </summary>
      <div className="pt-3 text-sm leading-6 text-ink-500">{children}</div>
    </details>
  );
}

export function LinkArrow({ children, href, dark = false }: { children: ReactNode; href: string; dark?: boolean }) {
  return (
    <a
      href={href}
      className={cn(
        'group inline-flex items-center gap-1.5 text-sm font-semibold transition',
        dark ? 'text-snow hover:text-rust-300' : 'text-ink-900 hover:text-rust-600',
      )}
    >
      {children}
      <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
    </a>
  );
}

export function KeyValue({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-paper-line/70 py-2.5 last:border-0">
      <span className="text-xs text-ink-500">{label}</span>
      <span className="text-right text-sm font-medium text-ink-900">{value}</span>
    </div>
  );
}

export function WinRate({ value }: { value: number }) {
  return <span className={value >= 50 ? 'text-gain' : 'text-ink-600'}>{pct(value)}</span>;
}

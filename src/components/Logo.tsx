import { cn } from '../lib/cn';

export function Logo({ dark = false, compact = false }: { dark?: boolean; compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        className={cn(
          'grid h-9 w-9 place-items-center rounded-[11px] shadow-sm',
          dark ? 'bg-snow text-night' : 'bg-ink-900 text-paper-soft',
        )}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none">
          <path d="M5 4v16" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M12 4v7.5c0 1.4 1.1 2.5 2.5 2.5H19" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="12" cy="19" r="1.7" fill="currentColor" />
        </svg>
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className={cn('font-display text-[19px] font-bold tracking-[-0.035em]', dark ? 'text-snow' : 'text-ink-900')}>
            viraam
          </span>
          <span className={cn('mt-1 text-[8px] font-semibold uppercase tracking-[0.22em]', dark ? 'text-snow/50' : 'text-ink-500')}>
            trading discipline
          </span>
        </span>
      )}
    </span>
  );
}

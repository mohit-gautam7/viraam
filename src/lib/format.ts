const inr0 = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const inr2 = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const num0 = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const num2 = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });

/** ₹ with the minus before the symbol, e.g. −₹12,340. */
export function money(n: number, decimals = false): string {
  if (!Number.isFinite(n)) return '—';
  const formatted = decimals ? inr2.format(Math.abs(n)) : inr0.format(Math.abs(n));
  return `${n < 0 ? '−' : ''}${formatted}`;
}

export function signedMoney(n: number, decimals = false): string {
  if (!Number.isFinite(n)) return '—';
  if (n === 0) return money(0, decimals);
  return `${n > 0 ? '+' : ''}${money(n, decimals)}`;
}

/** Compact Indian units: ₹1.05L, ₹1.12Cr, ₹18,400. */
export function compactMoney(n: number): string {
  if (!Number.isFinite(n)) return '—';
  const sign = n < 0 ? '−' : '';
  const abs = Math.abs(n);
  if (abs >= 1e7) return `${sign}₹${num2.format(abs / 1e7)}Cr`;
  if (abs >= 1e5) return `${sign}₹${num2.format(abs / 1e5)}L`;
  if (abs >= 1e3) return `${sign}₹${num0.format(abs / 1e3)}k`;
  return `${sign}₹${num0.format(abs)}`;
}

export function pct(n: number, digits = 1): string {
  if (!Number.isFinite(n)) return '—';
  return `${n.toFixed(digits)}%`;
}

export function signedPct(n: number, digits = 1): string {
  if (!Number.isFinite(n)) return '—';
  return `${n > 0 ? '+' : ''}${n.toFixed(digits)}%`;
}

export function num(n: number, digits = 0): string {
  if (!Number.isFinite(n)) return '—';
  return (digits === 0 ? num0 : new Intl.NumberFormat('en-IN', { maximumFractionDigits: digits })).format(n);
}

export function rMultiple(n: number): string {
  if (!Number.isFinite(n)) return '—';
  return `${n > 0 ? '+' : ''}${n.toFixed(2)}R`;
}

export function dateShort(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

export function dateWithYear(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function weekday(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', { weekday: 'short' });
}

export function timeShort(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });
}

export function dayKey(iso: string): string {
  const d = new Date(iso);
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function longDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

export function weekStart(iso: string): string {
  const d = new Date(iso);
  const day = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - day);
  d.setHours(0, 0, 0, 0);
  const month = `${d.getMonth() + 1}`.padStart(2, '0');
  const date = `${d.getDate()}`.padStart(2, '0');
  return `${d.getFullYear()}-${month}-${date}`;
}

export function weekRangeLabel(startIso: string): string {
  const start = new Date(startIso);
  const end = new Date(startIso);
  end.setDate(end.getDate() + 6);
  const opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
  return `${start.toLocaleDateString('en-IN', opts)} – ${end.toLocaleDateString('en-IN', opts)}`;
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

/** Profit factor text: ∞ when there are wins and no losses, N/A when undefined. */
export function profitFactorText(n: number): string {
  if (n === Infinity) return '∞ (no losses)';
  if (!Number.isFinite(n)) return 'N/A';
  return n.toFixed(2);
}

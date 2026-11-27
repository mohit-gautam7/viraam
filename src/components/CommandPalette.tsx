import * as Dialog from '@radix-ui/react-dialog';
import { Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { cn } from '../lib/cn';
import { signedMoney } from '../lib/format';
import { useStore } from '../store/useStore';

interface Item {
  id: string;
  label: string;
  hint: string;
  group: 'Go to' | 'Actions' | 'Trades';
  run: () => void;
}

export function CommandPalette({ routes }: { routes: { to: string; label: string }[] }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const navigate = useNavigate();
  const trades = useStore((s) => s.trades);
  const theme = useStore((s) => s.theme);
  const setTheme = useStore((s) => s.setTheme);
  const mode = useStore((s) => s.mode);
  const setMode = useStore((s) => s.setMode);
  const loadDemo = useStore((s) => s.loadDemo);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener('keydown', onKey);
    window.addEventListener('viraam:palette', onOpen);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('viraam:palette', onOpen);
    };
  }, []);

  const items = useMemo<Item[]>(() => {
    const go = (to: string) => () => navigate(to);
    const base: Item[] = [
      ...routes.map((r) => ({ id: r.to, label: r.label, hint: r.to.replace('/app/', ''), group: 'Go to' as const, run: go(r.to) })),
      { id: 'theme', label: theme === 'night' ? 'Switch to light (paper) theme' : 'Switch to dark (night) theme', hint: 'theme', group: 'Actions', run: () => setTheme(theme === 'night' ? 'paper' : 'night') },
      { id: 'mode', label: mode === 'advanced' ? 'Switch to Simple mode' : 'Switch to Advanced mode', hint: 'mode', group: 'Actions', run: () => setMode(mode === 'advanced' ? 'simple' : 'advanced') },
      { id: 'demo', label: 'Reload the synthetic demo journal', hint: 'replaces current trades', group: 'Actions', run: () => { loadDemo(); navigate('/app/dashboard'); } },
    ];
    const needle = q.trim().toLowerCase();
    const filtered = needle ? base.filter((i) => `${i.label} ${i.hint}`.toLowerCase().includes(needle)) : base;
    const tradeHits: Item[] = needle.length >= 2
      ? trades
          .filter((t) => `${t.id} ${t.symbol} ${t.setup} ${t.notes}`.toLowerCase().includes(needle))
          .slice(-8)
          .reverse()
          .map((t) => ({
            id: t.id,
            label: `${t.symbol} · ${t.date.replace('T', ' ')}`,
            hint: `${t.id} · ${signedMoney(t.grossPnl - t.costs)}`,
            group: 'Trades' as const,
            run: () => navigate(`/app/replay?trade=${encodeURIComponent(t.id)}`),
          }))
      : [];
    return [...filtered, ...tradeHits];
  }, [routes, q, trades, theme, mode, navigate, setTheme, setMode, loadDemo]);

  useEffect(() => setActive(0), [q]);

  const run = (i: Item | undefined) => {
    if (!i) return;
    i.run();
    setOpen(false);
    setQ('');
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-night/60 backdrop-blur-sm data-[state=open]:animate-fade" />
        <Dialog.Content
          className="fixed left-1/2 top-[12vh] z-[61] w-[calc(100vw-24px)] max-w-xl -translate-x-1/2 overflow-hidden rounded-2xl border border-paper-line bg-paper-card shadow-lift focus:outline-none data-[state=open]:animate-rise"
          aria-describedby={undefined}
        >
          <Dialog.Title className="sr-only">Command palette</Dialog.Title>
          <div className="flex items-center gap-2 border-b border-paper-line px-4">
            <Search className="h-4 w-4 text-ink-500" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(items.length - 1, a + 1)); }
                if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
                if (e.key === 'Enter') { e.preventDefault(); run(items[active]); }
              }}
              placeholder="Search pages, actions, trades (symbol or ID)…"
              className="h-12 w-full bg-transparent text-sm text-ink-900 placeholder:text-ink-500 focus:outline-none"
              role="combobox"
              aria-expanded="true"
              aria-controls="palette-list"
              aria-activedescendant={items[active] ? `pal-${items[active].id}` : undefined}
            />
            <span className="kbd">Esc</span>
          </div>
          <ul id="palette-list" role="listbox" className="scroll-thin max-h-[50vh] overflow-y-auto p-2">
            {items.length === 0 && <li className="px-3 py-6 text-center text-sm text-ink-500">No matches.</li>}
            {items.map((i, idx) => (
              <li
                key={`${i.group}-${i.id}`}
                id={`pal-${i.id}`}
                role="option"
                aria-selected={idx === active}
                onMouseEnter={() => setActive(idx)}
                onClick={() => run(i)}
                className={cn('flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm', idx === active ? 'bg-rust-50 text-ink-900' : 'text-ink-700')}
              >
                <span className="truncate">{i.label}</span>
                <span className="shrink-0 text-[10px] uppercase tracking-[0.1em] text-ink-500">{i.group === 'Go to' ? i.hint : i.group === 'Trades' ? i.hint : i.group}</span>
              </li>
            ))}
          </ul>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

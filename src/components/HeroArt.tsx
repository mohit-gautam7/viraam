import { Suspense, lazy, useEffect, useState } from 'react';
import { useStore } from '../store/useStore';

const ThreeHero = lazy(() => import('./ThreeHero'));

export function HeroArt() {
  const reducedMotion = useStore((s) => s.reducedMotion);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const media = window.matchMedia('(min-width: 900px) and (prefers-reduced-motion: no-preference)');
    const cores = navigator.hardwareConcurrency ?? 4;
    const update = () => setEnabled(media.matches && cores >= 4 && !reducedMotion);
    update();
    media.addEventListener?.('change', update);
    return () => media.removeEventListener?.('change', update);
  }, [reducedMotion]);

  return (
    <div className="relative h-[380px] w-full overflow-hidden rounded-[26px] border border-paper-soft/10 bg-[radial-gradient(circle_at_70%_30%,#24303c_0%,#0f141b_55%,#0b0f14_100%)] sm:h-[460px] lg:h-[500px]">
      <div className="absolute inset-0 hero-grid opacity-60" aria-hidden="true" />
      <div className="absolute -right-20 -top-24 h-72 w-72 rounded-full bg-rust-500/25 blur-3xl" aria-hidden="true" />
      <div className="absolute -bottom-24 left-0 h-64 w-64 rounded-full bg-teal-500/15 blur-3xl" aria-hidden="true" />
      {enabled ? (
        <Suspense fallback={<StaticArt />}>
          <div className="absolute inset-0">
            <ThreeHero />
          </div>
        </Suspense>
      ) : (
        <StaticArt />
      )}
      <div className="absolute inset-x-4 bottom-4 rounded-2xl border border-paper-soft/15 bg-ink-950/60 p-4 backdrop-blur-md sm:inset-x-5 sm:bottom-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-[9px] font-semibold uppercase tracking-[0.18em] text-paper-soft/45">Discipline score</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-display text-3xl font-semibold tracking-[-0.04em] text-paper-soft">68</span>
              <span className="text-[10px] text-rust-300">C · inconsistent</span>
            </div>
          </div>
          <div className="text-right">
            <div className="text-[9px] font-semibold uppercase tracking-[0.18em] text-paper-soft/45">Rule-breaking trades</div>
            <div className="mono mt-1 text-lg font-semibold text-rust-300">−₹18,420</div>
          </div>
        </div>
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-paper-soft/10">
          <div className="h-full w-[68%] rounded-full bg-gradient-to-r from-rust-500 to-gold" />
        </div>
        <div className="mt-2 text-[9px] text-paper-soft/40">Illustrative synthetic demo · not a performance claim</div>
      </div>
    </div>
  );
}

function StaticArt() {
  return (
    <div className="absolute inset-0 grid place-items-center" aria-hidden="true">
      <div className="relative h-60 w-60 sm:h-72 sm:w-72">
        <div className="absolute inset-0 rounded-full border-[14px] border-rust-500/80 shadow-[0_0_80px_rgba(210,98,44,0.3)]" style={{ transform: 'rotateX(58deg) rotateZ(-18deg)' }} />
        <div className="absolute inset-10 rounded-full border border-paper-soft/25" style={{ transform: 'rotateX(62deg) rotateZ(18deg)' }} />
        <div className="absolute inset-0 grid place-items-center">
          <div className="h-20 w-20 rotate-12 rounded-[22px] bg-gradient-to-br from-teal-300 to-teal-600 shadow-[0_16px_50px_rgba(22,125,108,0.4)]" />
        </div>
        <div className="absolute bottom-2 left-1/2 h-10 w-1 -translate-x-[72px] rounded bg-rust-200/70" />
        <div className="absolute bottom-2 left-1/2 h-16 w-1 translate-x-[38px] rounded bg-rust-200/60" />
        <div className="absolute bottom-2 left-1/2 h-7 w-1 translate-x-[76px] rounded bg-loss/70" />
      </div>
    </div>
  );
}

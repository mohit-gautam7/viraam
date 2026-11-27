import { Component, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';

let webgl: boolean | null = null;
/** True when the browser can create a WebGL context. Cached after the first check. */
export function hasWebGL(): boolean {
  if (webgl !== null) return webgl;
  try {
    const c = document.createElement('canvas');
    webgl = Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    webgl = false;
  }
  return webgl;
}

class Boundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/**
 * Renders 3D children only when WebGL works; otherwise (or on any render error) the 2D fallback.
 * `children` receives `visible`, false while the element is offscreen, so callers can pause rendering.
 */
export function Safe3D({ fallback, children, className }: { fallback: ReactNode; children: (visible: boolean) => ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [ok] = useState(() => typeof document !== 'undefined' && hasWebGL());
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '120px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={className}>
      {ok ? (
        <Boundary fallback={fallback}>
          <Suspense fallback={<div className="h-full w-full animate-pulseSoft rounded-2xl bg-paper-deep/40" />}>{children(visible)}</Suspense>
        </Boundary>
      ) : (
        fallback
      )}
    </div>
  );
}

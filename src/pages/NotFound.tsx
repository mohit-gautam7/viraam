import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Logo } from '../components/Logo';

export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center bg-paper px-6">
      <div className="text-center">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <div className="mono text-xs text-rust-600">404</div>
        <h1 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] text-ink-900">This page took a different trade.</h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-ink-500">The route does not exist. Head back to the dashboard or open the demo.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/app/dashboard" className="btn-primary"><ArrowLeft className="h-4 w-4" /> Dashboard</Link>
          <Link to="/" className="btn-ghost">Home</Link>
        </div>
      </div>
    </div>
  );
}

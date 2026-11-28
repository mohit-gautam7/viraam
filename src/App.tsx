import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Logo } from './components/Logo';
import { useStore } from './store/useStore';

// Landing is part of the entry bundle: no second request before first paint on '/'.
import Landing from './pages/Landing';
const AppShell = lazy(() => import('./components/AppShell').then((m) => ({ default: m.AppShell })));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const ImportPage = lazy(() => import('./pages/ImportPage'));
const RiskChecker = lazy(() => import('./pages/RiskChecker'));
const Behaviour = lazy(() => import('./pages/Behaviour'));
const Assistant = lazy(() => import('./pages/Assistant'));
const Journal = lazy(() => import('./pages/Journal'));
const ScenarioLab = lazy(() => import('./pages/ScenarioLab'));
const Replay = lazy(() => import('./pages/Replay'));
const Reports = lazy(() => import('./pages/Reports'));
const WeeklyReview = lazy(() => import('./pages/WeeklyReview'));
const Methodology = lazy(() => import('./pages/Methodology'));
const MarketContext = lazy(() => import('./pages/MarketContext'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const NotFound = lazy(() => import('./pages/NotFound'));

function Loader() {
  return (
    <div className="grid min-h-[60vh] place-items-center bg-paper">
      <div className="flex flex-col items-center gap-3">
        <div className="animate-pulseSoft">
          <Logo />
        </div>
        <div className="text-[10px] uppercase tracking-[0.16em] text-ink-500">Loading the evidence</div>
      </div>
    </div>
  );
}

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const loadDemo = useStore((s) => s.loadDemo);
  const reducedMotion = useStore((s) => s.reducedMotion);
  const theme = useStore((s) => s.theme);

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reducedMotion);
  }, [reducedMotion]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('demo') === '1') {
      loadDemo();
      navigate('/app/dashboard', { replace: true });
    }
  }, [location.search, loadDemo, navigate]);

  return (
    <Suspense fallback={<Loader />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/app" element={<AppShell />}>
          <Route index element={<Navigate to="/app/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="import" element={<ImportPage />} />
          <Route path="risk-check" element={<RiskChecker />} />
          <Route path="behaviour" element={<Behaviour />} />
          <Route path="assistant" element={<Assistant />} />
          <Route path="journal" element={<Journal />} />
          <Route path="scenario" element={<ScenarioLab />} />
          <Route path="replay" element={<Replay />} />
          <Route path="reports" element={<Reports />} />
          <Route path="review" element={<WeeklyReview />} />
          <Route path="methodology" element={<Methodology />} />
          <Route path="market" element={<MarketContext />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}

import { useEffect, useState } from 'react';
import { useRoute, type Route } from './lib/useRoute';
import { useStore } from './store/store';
import { useReducedMotion } from './lib/useMedia';
import HomeScreen from './screens/HomeScreen';
import MethodScreen from './screens/MethodScreen';
import VersusScreen from './screens/VersusScreen';
import LevelsScreen from './screens/LevelsScreen';
import HelpScreen from './screens/HelpScreen';
import Splash from './components/Splash';
import Toasts from './components/Toasts';
import ErrorBoundary from './components/ErrorBoundary';
import { Toggle } from './components/ui';

const NAV: { route: Route; label: string; short: string }[] = [
  { route: 'home', label: 'Home', short: 'Home' },
  { route: 'bisection', label: 'Bisection', short: 'Bisect' },
  { route: 'secant', label: 'Secant', short: 'Secant' },
  { route: 'versus', label: 'Versus', short: 'Versus' },
  { route: 'levels', label: 'Levels', short: 'Levels' },
  { route: 'help', label: 'Help', short: 'Help' },
];

export default function App() {
  const { route, sub } = useRoute();
  const effects = useStore((s) => s.settings.effects);
  const setSetting = useStore((s) => s.setSetting);
  const stars = useStore((s) => s.stars);
  const reduced = useReducedMotion();
  const [splash, setSplash] = useState(() => effects && !reduced && !sessionStorage.getItem('oq-booted'));

  useEffect(() => {
    document.documentElement.dataset.effects = effects && !reduced ? 'on' : 'off';
  }, [effects, reduced]);

  useEffect(() => {
    const names: Record<Route, string> = { home: 'Home', bisection: 'Bisection', secant: 'Secant', versus: 'Versus', levels: 'Levels', help: 'Help' };
    document.title = `${names[route]} · OptiQuest`;
  }, [route]);

  const totalStars = Object.values(stars).reduce((a, b) => a + b, 0);

  return (
    <>
      {splash && (
        <Splash
          onDone={() => {
            sessionStorage.setItem('oq-booted', '1');
            setSplash(false);
          }}
        />
      )}
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="topbar">
        <a className="brand" href="#/home" aria-label="OptiQuest home">
          <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden>
            <rect width="32" height="32" rx="8" fill="rgba(255,255,255,0.06)" />
            <path d="M5 9 Q16 34 27 9" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="16" cy="21.5" r="3" fill="#34d399" />
          </svg>
          <span>
            Opti<b>Quest</b>
          </span>
        </a>
        <nav className="nav" aria-label="Main">
          {NAV.map((n) => (
            <a key={n.route} href={`#/${n.route}`} className={route === n.route ? 'active' : ''} aria-current={route === n.route ? 'page' : undefined}>
              <span className="nav-long">{n.label}</span>
              <span className="nav-short">{n.short}</span>
            </a>
          ))}
        </nav>
        <a className="star-count" href="#/levels" aria-label={`${totalStars} stars earned`}>
          ★ {totalStars}
        </a>
      </header>

      <main id="main" tabIndex={-1}>
        <ErrorBoundary key={route + sub}>
          {route === 'home' && <HomeScreen />}
          {route === 'bisection' && <MethodScreen method="bisection" />}
          {route === 'secant' && <MethodScreen method="secant" />}
          {route === 'versus' && <VersusScreen sub={sub} />}
          {route === 'levels' && <LevelsScreen sub={sub} />}
          {route === 'help' && <HelpScreen sub={sub} />}
        </ErrorBoundary>
      </main>

      <footer className="footer">
        <span>OptiQuest · CCS 239 · Group 8</span>
        <Toggle checked={effects} onChange={(v) => setSetting('effects', v)} label={`Effects: ${effects ? 'ON' : 'OFF'}`} />
      </footer>
      <Toasts />
    </>
  );
}

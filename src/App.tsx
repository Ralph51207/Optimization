import { useEffect } from 'react';
import { useRoute, type Route } from './lib/useRoute';
import { useStore } from './store/store';
import HomeScreen from './screens/HomeScreen';
import MethodScreen from './screens/MethodScreen';
import VersusScreen from './screens/VersusScreen';
import LevelsScreen from './screens/LevelsScreen';
import HelpScreen from './screens/HelpScreen';
import Toasts from './components/Toasts';
import ErrorBoundary from './components/ErrorBoundary';

const NAV: { route: Route; label: string }[] = [
  { route: 'home', label: 'Home' },
  { route: 'bisection', label: 'Bisection' },
  { route: 'secant', label: 'Secant' },
  { route: 'versus', label: 'Compare' },
  { route: 'levels', label: 'Levels' },
  { route: 'help', label: 'Help' },
];

const TITLES: Record<Route, string> = {
  home: 'OptiQuest',
  bisection: 'Bisection method, OptiQuest',
  secant: 'Secant method, OptiQuest',
  versus: 'Compare both methods, OptiQuest',
  levels: 'Levels, OptiQuest',
  help: 'Help, OptiQuest',
};

export default function App() {
  const { route, sub } = useRoute();
  const theme = useStore((s) => s.settings.theme);
  const setSetting = useStore((s) => s.setSetting);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#16181d' : '#ffffff');
  }, [theme]);

  useEffect(() => {
    document.title = TITLES[route];
  }, [route]);

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="topbar">
        <a className="brand" href="#/home">
          OptiQuest
        </a>
        <nav className="nav" aria-label="Main">
          {NAV.map((n) => (
            <a key={n.route} href={`#/${n.route}`} aria-current={route === n.route ? 'page' : undefined}>
              {n.label}
            </a>
          ))}
        </nav>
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
        <p>
          OptiQuest was made for CCS 239, Optimization Theory and Application, by Group 8: Capayan, Quinjie Benedict E.; Chua, Ralph Martin D.; Diana, Gabriel M.;
          Libuna, Donjie C.
        </p>
        <button type="button" className="link-btn" onClick={() => setSetting('theme', theme === 'dark' ? 'light' : 'dark')}>
          {theme === 'dark' ? 'Use light mode' : 'Use dark mode'}
        </button>
      </footer>
      <Toasts />
    </>
  );
}

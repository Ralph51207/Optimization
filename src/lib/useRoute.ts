import { useEffect, useState } from 'react';

export type Route = 'home' | 'bisection' | 'secant' | 'versus' | 'levels' | 'help';
const ROUTES: Route[] = ['home', 'bisection', 'secant', 'versus', 'levels', 'help'];

function read(): { route: Route; sub: string } {
  const h = window.location.hash.replace(/^#\/?/, '');
  const [r, sub = ''] = h.split('/');
  return { route: (ROUTES as string[]).includes(r) ? (r as Route) : 'home', sub };
}

export function navigate(route: Route, sub = '') {
  window.location.hash = `/${route}${sub ? '/' + sub : ''}`;
}

export function useRoute() {
  const [state, setState] = useState(read);
  useEffect(() => {
    const on = () => {
      setState(read());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return state;
}

import type { Classification, RealFn } from './types';

export const isNum = (v: number): boolean => typeof v === 'number' && Number.isFinite(v);

/** Wrap a function so it counts its own calls and never throws. */
export function counted(fn: RealFn): { fn: RealFn; count: () => number } {
  let n = 0;
  return {
    fn: (x: number) => {
      n++;
      try {
        const v = fn(x);
        return typeof v === 'number' ? v : NaN;
      } catch {
        return NaN;
      }
    },
    count: () => n,
  };
}

/** Classify a stationary point from the sign of f''(x*). */
export function classify(d2: number): Classification {
  if (!isNum(d2)) return 'inconclusive';
  if (Math.abs(d2) < 1e-7) return 'inconclusive';
  return d2 > 0 ? 'local-min' : 'local-max';
}

export function safeCall(fn: RealFn, x: number): number {
  try {
    const v = fn(x);
    return typeof v === 'number' ? v : NaN;
  } catch {
    return NaN;
  }
}

export function fmtShort(v: number): string {
  if (!isNum(v)) return String(v);
  if (v === 0) return '0';
  const a = Math.abs(v);
  if (a >= 1e5 || a < 1e-4) return v.toExponential(3);
  return String(Number(v.toPrecision(6)));
}

/** Expected Bisection iterations for the half-width criterion used here: floor(log2((b-a)/tol)) + 1. */
export function expectedBisectionIterations(a: number, b: number, tol: number): number {
  return Math.floor(Math.log2((b - a) / tol)) + 1;
}

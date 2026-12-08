import type { BisectionConfig, BisectionIteration, BisectionRun, FunctionBundle } from './types';
import { classify, counted, fmtShort, isNum, safeCall } from './util';

/**
 * Bisection Method for Optimization: bisection applied to f'.
 * Minimize requires f'(a) <= 0 <= f'(b) (not both zero); Maximize flips the signs.
 */
export function runBisection(fb: FunctionBundle, config: BisectionConfig): BisectionRun {
  const f = counted(fb.f);
  const df = counted(fb.df);
  const notes: string[] = [];
  const base = (): Omit<BisectionRun, 'status' | 'message' | 'summary' | 'iterations' | 'endpointDf'> => ({
    method: 'bisection',
    mode: 'optimize',
    config,
    notes,
    evals: { f: f.count(), df: df.count() },
    derivativeSource: fb.derivativeSource,
  });

  const { a: a0, b: b0, tol, maxIter, criterion, goal } = config;

  if (!isNum(a0) || !isNum(b0)) {
    return { ...base(), status: 'INVALID_INPUT', message: 'Both endpoints must be real numbers.', summary: null, iterations: [], endpointDf: [NaN, NaN] };
  }
  if (a0 >= b0) {
    return { ...base(), status: 'INVALID_INPUT', message: 'Left endpoint must be smaller than right endpoint.', summary: null, iterations: [], endpointDf: [NaN, NaN] };
  }
  if (!isNum(tol) || tol <= 0) {
    return { ...base(), status: 'INVALID_INPUT', message: 'Tolerance must be a positive number.', summary: null, iterations: [], endpointDf: [NaN, NaN] };
  }
  const maxN = Math.max(1, Math.min(10000, Math.floor(isNum(maxIter) ? maxIter : 50)));

  const dfa = df.fn(a0);
  const dfb = df.fn(b0);
  const fa = f.fn(a0);
  const fbv = f.fn(b0);
  if (!isNum(dfa) || !isNum(fa)) {
    return {
      ...base(),
      status: 'DOMAIN_ERROR',
      message: `The function (or its derivative) is undefined at the left endpoint x = ${fmtShort(a0)}. Try shrinking the interval.`,
      summary: null, iterations: [], endpointDf: [dfa, dfb],
    };
  }
  if (!isNum(dfb) || !isNum(fbv)) {
    return {
      ...base(),
      status: 'DOMAIN_ERROR',
      message: `The function (or its derivative) is undefined at the right endpoint x = ${fmtShort(b0)}. Try shrinking the interval.`,
      summary: null, iterations: [], endpointDf: [dfa, dfb],
    };
  }

  const s = goal === 'min' ? 1 : -1;
  const valid = s * dfa <= 0 && s * dfb >= 0 && !(dfa === 0 && dfb === 0);
  if (!valid) {
    const need = goal === 'min' ? "f'(a) < 0 and f'(b) > 0" : "f'(a) > 0 and f'(b) < 0";
    return {
      ...base(),
      status: 'INVALID_BRACKET',
      message: `To ${goal === 'min' ? 'minimize' : 'maximize'}, Bisection needs ${need}, but f'(a) = ${fmtShort(dfa)} and f'(b) = ${fmtShort(dfb)}. The bracket does not trap a ${goal === 'min' ? 'minimum' : 'maximum'}.`,
      summary: null, iterations: [], endpointDf: [dfa, dfb],
    };
  }

  // Non-blocking note: several stationary points of the requested kind inside [a, b]?
  if (countSignChanges(fb.df, a0, b0, s) > 1) {
    notes.push(`This interval may contain more than one ${goal === 'min' ? 'minimum' : 'maximum'}; Bisection will find one of them.`);
  }
  if (tol < 1e-14) notes.push('The tolerance is below about 1e-14, so the result may be limited by floating-point precision.');

  const iterations: BisectionIteration[] = [];
  let a = a0;
  let b = b0;
  let status: BisectionRun['status'] = 'MAX_ITERATIONS';
  let failMsg = '';

  for (let n = 1; n <= maxN; n++) {
    const c = (a + b) / 2;
    const dfc = df.fn(c);
    const fc = f.fn(c);
    const errorBound = (b - a) / 2;
    if (!isNum(dfc) || !isNum(fc)) {
      status = 'DOMAIN_ERROR';
      failMsg = `The function is undefined at the midpoint x = ${fmtShort(c)}. Try a smaller interval that avoids it.`;
      break;
    }
    let decision: BisectionIteration['decision'];
    let nextA = a;
    let nextB = b;
    if (dfc === 0) {
      decision = 'HIT';
      nextA = c;
      nextB = c;
    } else if (s * dfc > 0) {
      decision = 'LEFT';
      nextB = c;
    } else {
      decision = 'RIGHT';
      nextA = c;
    }
    iterations.push({ n, a, b, c, dfc, fc, errorBound, decision, nextA, nextB });

    const byWidth = errorBound < tol;
    const byDeriv = Math.abs(dfc) < tol;
    const stop =
      decision === 'HIT' ||
      (criterion === 'halfwidth' && byWidth) ||
      (criterion === 'derivative' && byDeriv) ||
      (criterion === 'either' && (byWidth || byDeriv));
    a = nextA;
    b = nextB;
    if (stop) {
      status = 'CONVERGED';
      break;
    }
    if (b - a === 0 || (a + b) / 2 === a || (a + b) / 2 === b) {
      // Floating point cannot split the bracket any further.
      status = 'CONVERGED';
      notes.push('Stopped because floating-point precision cannot split the bracket any further.');
      break;
    }
  }

  const last = iterations[iterations.length - 1];
  const summary = last
    ? (() => {
        const x = last.c;
        const d2 = safeCall(fb.d2f, x);
        return {
          iterations: iterations.length,
          x,
          fx: last.fc,
          dfx: last.dfc,
          d2fx: d2,
          finalError: last.errorBound,
          finalInterval: [last.nextA, last.nextB] as [number, number],
          classification: classify(d2),
        };
      })()
    : null;

  let message: string;
  if (status === 'CONVERGED') {
    message = `Converged after ${iterations.length} iteration${iterations.length === 1 ? '' : 's'}: x* ≈ ${fmtShort(summary!.x)}.`;
  } else if (status === 'MAX_ITERATIONS') {
    message = `Reached the limit of ${maxN} iterations before meeting the tolerance. Raise the limit or loosen the tolerance.`;
  } else {
    message = failMsg;
  }

  return {
    ...base(),
    evals: { f: f.count(), df: df.count() },
    status,
    message,
    summary,
    iterations,
    endpointDf: [dfa, dfb],
  };
}

/** Count sign changes of s*f' from negative to positive on a sampled grid. */
export function countSignChanges(df: (x: number) => number, a: number, b: number, s: number, samples = 400): number {
  let count = 0;
  let prev = NaN;
  for (let i = 0; i <= samples; i++) {
    const x = a + ((b - a) * i) / samples;
    const v = s * safeCall(df, x);
    if (!isNum(v)) continue;
    if (isNum(prev) && prev < 0 && v > 0) count++;
    if (v !== 0) prev = v;
  }
  return count;
}

/**
 * "Find a valid bracket": scan [lo, hi] for a sign change of f' in the required
 * direction and widen it as far as possible without crossing another stationary point.
 * Prefers the change closest to `center`.
 */
export function findValidBracket(
  df: (x: number) => number,
  lo: number,
  hi: number,
  goal: 'min' | 'max',
  center = (lo + hi) / 2,
  samples = 800,
): [number, number] | null {
  if (!(hi > lo)) return null;
  const s = goal === 'min' ? 1 : -1;
  const xs: number[] = [];
  const vs: number[] = [];
  for (let i = 0; i <= samples; i++) {
    const x = lo + ((hi - lo) * i) / samples;
    xs.push(x);
    vs.push(s * safeCall(df, x));
  }
  let best = -1;
  let bestDist = Infinity;
  for (let i = 0; i < samples; i++) {
    // A grid point may land exactly on the stationary point (f' = 0): accept 0 on the right.
    const right = vs[i + 1] > 0 || (vs[i + 1] === 0 && i + 2 <= samples && vs[i + 2] > 0);
    if (isNum(vs[i]) && isNum(vs[i + 1]) && vs[i] < 0 && right) {
      const d = Math.abs((xs[i] + xs[i + 1]) / 2 - center);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
  }
  if (best < 0) return null;
  let L = best;
  while (L - 1 >= 0 && isNum(vs[L - 1]) && vs[L - 1] < 0) L--;
  let R = best + 1;
  if (vs[R] === 0) R++;
  while (R + 1 <= samples && isNum(vs[R + 1]) && vs[R + 1] > 0) R++;
  const round = (v: number) => Number(v.toPrecision(6));
  return [round(xs[L]), round(xs[R])];
}

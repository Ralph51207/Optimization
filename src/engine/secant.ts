import type { FunctionBundle, SecantConfig, SecantIteration, SecantRun } from './types';
import { classify, counted, fmtShort, isNum, safeCall } from './util';

/**
 * Secant method.
 *  - optimize mode: root-finding on g = f'  (finds a stationary point of f)
 *  - root mode:     root-finding on g = f
 * x_{n+1} = x_n - g(x_n) (x_n - x_{n-1}) / (g(x_n) - g(x_{n-1}))
 */
export function runSecant(fb: FunctionBundle, config: SecantConfig): SecantRun {
  const f = counted(fb.f);
  const df = counted(fb.df);
  const optimize = config.mode === 'optimize';
  const g = optimize ? df.fn : f.fn;
  const gName = optimize ? "f'" : 'f';
  const notes: string[] = [];

  const finish = (partial: Pick<SecantRun, 'status' | 'message' | 'summary' | 'iterations'> & { escapedAt?: number }): SecantRun => ({
    method: 'secant',
    mode: config.mode,
    config,
    notes,
    evals: { f: f.count(), df: df.count() },
    derivativeSource: fb.derivativeSource,
    ...partial,
  });

  const { x0, x1, tol, maxIter, criterion } = config;
  if (!isNum(x0) || !isNum(x1)) {
    return finish({ status: 'INVALID_INPUT', message: 'Both initial guesses x₀ and x₁ must be real numbers.', summary: null, iterations: [] });
  }
  if (x0 === x1) {
    return finish({ status: 'INVALID_INPUT', message: 'The initial guesses x₀ and x₁ must be different, otherwise no secant line can be drawn.', summary: null, iterations: [] });
  }
  if (!isNum(tol) || tol <= 0) {
    return finish({ status: 'INVALID_INPUT', message: 'Tolerance must be a positive number.', summary: null, iterations: [] });
  }
  if (tol < 1e-14) notes.push('The tolerance is below about 1e-14, so the result may be limited by floating-point precision.');
  const maxN = Math.max(1, Math.min(10000, Math.floor(isNum(maxIter) ? maxIter : 50)));

  const width = Math.abs(config.windowWidth && config.windowWidth > 0 ? config.windowWidth : x1 - x0);
  const factor = config.windowFactor ?? 100;
  const mid = (x0 + x1) / 2;
  const winLo = mid - factor * width;
  const winHi = mid + factor * width;

  let xPrev = x0;
  let xCur = x1;
  let gPrev = g(xPrev);
  let gCur = g(xCur);
  if (!isNum(gPrev)) {
    return finish({ status: 'DOMAIN_ERROR', message: `${gName} is undefined at x₀ = ${fmtShort(x0)}. Pick a starting guess inside the function's domain.`, summary: null, iterations: [], escapedAt: x0 });
  }
  if (!isNum(gCur)) {
    return finish({ status: 'DOMAIN_ERROR', message: `${gName} is undefined at x₁ = ${fmtShort(x1)}. Pick a starting guess inside the function's domain.`, summary: null, iterations: [], escapedAt: x1 });
  }

  const iterations: SecantIteration[] = [];
  let status: SecantRun['status'] = 'MAX_ITERATIONS';
  let message = '';
  let escapedAt: number | undefined;

  for (let n = 1; n <= maxN; n++) {
    const denom = gCur - gPrev;
    const scale = Math.max(Math.abs(gCur), Math.abs(gPrev), 1e-300);
    if (denom === 0 || Math.abs(denom) <= 1e-14 * scale) {
      if (gCur === 0) {
        // Already exactly on a root: nothing to do.
        status = 'CONVERGED';
        break;
      }
      status = 'FLAT_SECANT';
      message = `${gName}(xₙ) and ${gName}(xₙ₋₁) are equal (${fmtShort(gCur)}), so the secant line is horizontal and never crosses the axis. Try different starting points.`;
      break;
    }
    const xNext = xCur - (gCur * (xCur - xPrev)) / denom;
    if (!isNum(xNext)) {
      status = 'DIVERGED';
      escapedAt = xCur;
      message = `The next iterate blew up to ${String(xNext)}. Secant diverged near x = ${fmtShort(xCur)}.`;
      break;
    }
    const gNext = g(xNext);
    const fNext = optimize ? f.fn(xNext) : gNext;
    const error = Math.abs(xNext - xCur);
    iterations.push({ n, xPrev, xCur, gPrev, gCur, xNext, fNext, gNext, error });

    if (!isNum(gNext) || !isNum(fNext)) {
      status = 'DOMAIN_ERROR';
      escapedAt = xNext;
      message = `Secant jumped to x = ${fmtShort(xNext)}, where the function is undefined (diverged / out of domain). Try starting points closer to the answer.`;
      break;
    }
    if (xNext < winLo || xNext > winHi) {
      status = 'DIVERGED';
      escapedAt = xNext;
      message = `Secant escaped the safe window [${fmtShort(winLo)}, ${fmtShort(winHi)}] at x = ${fmtShort(xNext)}. It has no convergence guarantee; try starting points closer to the answer.`;
      break;
    }

    const byStep = error < tol;
    const byResidual = Math.abs(gNext) < tol;
    const stop =
      gNext === 0 ||
      (criterion === 'step' && byStep) ||
      (criterion === 'residual' && byResidual) ||
      (criterion === 'either' && (byStep || byResidual));
    xPrev = xCur;
    gPrev = gCur;
    xCur = xNext;
    gCur = gNext;
    if (stop) {
      status = 'CONVERGED';
      break;
    }
  }

  const last = iterations[iterations.length - 1];
  let summary: SecantRun['summary'] = null;
  const xStar = last ? last.xNext : status === 'CONVERGED' ? xCur : NaN;
  if (isNum(xStar) && (status === 'CONVERGED' || status === 'MAX_ITERATIONS' || status === 'FLAT_SECANT')) {
    const d2 = safeCall(fb.d2f, xStar);
    const fx = safeCall(fb.f, xStar);
    const dfx = safeCall(fb.df, xStar);
    summary = {
      iterations: iterations.length,
      x: xStar,
      fx,
      dfx,
      d2fx: d2,
      finalError: last ? last.error : 0,
      classification: optimize ? classify(d2) : 'n/a',
    };
  }

  if (status === 'CONVERGED') {
    message = `Converged after ${iterations.length} iteration${iterations.length === 1 ? '' : 's'}: x* ≈ ${fmtShort(xStar)}.`;
    if (optimize && summary) {
      if (config.goal === 'min' && summary.classification === 'local-max') {
        notes.push('Secant found a stationary point, but it is a maximum, not a minimum.');
      } else if (config.goal === 'max' && summary.classification === 'local-min') {
        notes.push('Secant found a stationary point, but it is a minimum, not a maximum.');
      } else if (summary.classification === 'inconclusive') {
        notes.push("f''(x*) is about 0, so this stationary point may be a saddle / inflection point.");
      }
    }
  } else if (status === 'MAX_ITERATIONS') {
    message = `Reached the limit of ${maxN} iterations before meeting the tolerance. Raise the limit or loosen the tolerance.`;
  }

  return finish({ status, message, summary, iterations, escapedAt });
}

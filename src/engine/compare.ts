import { runBisection } from './bisection';
import { runSecant } from './secant';
import type { BisectionRun, FunctionBundle, Goal, SecantRun } from './types';
import { fmtShort, isNum } from './util';

/**
 * Reference answer for the Versus error chart: a very tight Bisection run.
 * Falls back to a tight Secant run when the bracket is invalid.
 */
export function referenceAnswer(fb: FunctionBundle, a: number, b: number, goal: Goal, x0 = a, x1 = b): number {
  const bis = runBisection(fb, { fnText: '', a, b, tol: 1e-13, maxIter: 400, criterion: 'halfwidth', goal });
  if (bis.status === 'CONVERGED' && bis.summary) return bis.summary.x;
  const sec = runSecant(fb, { fnText: '', x0, x1, tol: 1e-14, maxIter: 400, criterion: 'step', goal, mode: 'optimize', windowWidth: b - a });
  if (sec.status === 'CONVERGED' && sec.summary) return sec.summary.x;
  return NaN;
}

export function bisectionErrors(run: BisectionRun, ref: number): number[] {
  return run.iterations.map((it) => Math.abs(it.c - ref));
}

export function secantErrors(run: SecantRun, ref: number): number[] {
  return run.iterations.map((it) => Math.abs(it.xNext - ref));
}

export type Winner = 'bisection' | 'secant' | 'tie' | 'none';

export interface Scoreboard {
  fewestIterations: Winner;
  fewestEvaluations: Winner;
  smallestGradient: Winner;
}

/** A run only counts as a success if it converged to the kind of point that was asked for. */
export function succeeded(r: BisectionRun | SecantRun): boolean {
  if (r.status !== 'CONVERGED' || !r.summary) return false;
  if (r.mode !== 'optimize') return true;
  const c = r.summary.classification;
  return r.config.goal === 'min' ? c === 'local-min' : c === 'local-max';
}
const ok = succeeded;

function pick(bOk: boolean, sOk: boolean, bv: number, sv: number, relTie = 0): Winner {
  if (!bOk && !sOk) return 'none';
  if (bOk && !sOk) return 'bisection';
  if (!bOk && sOk) return 'secant';
  if (Math.abs(bv - sv) <= relTie * Math.max(Math.abs(bv), Math.abs(sv))) return 'tie';
  return bv < sv ? 'bisection' : 'secant';
}

export function scoreboard(bis: BisectionRun, sec: SecantRun): Scoreboard {
  const bOk = ok(bis);
  const sOk = ok(sec);
  const totalEvals = (r: BisectionRun | SecantRun) => r.evals.f + r.evals.df;
  return {
    fewestIterations: pick(bOk, sOk, bis.iterations.length, sec.iterations.length),
    fewestEvaluations: pick(bOk, sOk, totalEvals(bis), totalEvals(sec)),
    smallestGradient: pick(
      bOk,
      sOk,
      Math.abs(bis.summary?.dfx ?? Infinity),
      Math.abs(sec.summary?.dfx ?? Infinity),
      1e-9,
    ),
  };
}

/** Plain-language verdict, generated from the actual results. */
export function verdict(bis: BisectionRun, sec: SecantRun, tol: number): string {
  const bOk = ok(bis);
  const sOk = ok(sec);
  const bn = bis.iterations.length;
  const sn = sec.iterations.length;
  const parts: string[] = [];
  if (bOk && sOk) {
    const bx = bis.summary!.x;
    const sx = sec.summary!.x;
    if (sn < bn) parts.push(`Secant reached the tolerance in ${sn} iteration${sn === 1 ? '' : 's'} versus ${bn} for Bisection`);
    else if (bn < sn) parts.push(`Bisection reached the tolerance in ${bn} iteration${bn === 1 ? '' : 's'} versus ${sn} for Secant`);
    else parts.push(`Both methods needed ${bn} iterations`);
    parts[0] += sn < bn
      ? ', but Bisection was guaranteed to converge because the bracket was valid.'
      : bn < sn
        ? '. Secant has no bracket, so its speed depends heavily on the starting guesses.'
        : '.';
    if (Math.abs(bx - sx) > Math.max(10 * tol, 1e-6 * Math.max(1, Math.abs(bx)))) {
      parts.push(`They landed on different points (Bisection x* ≈ ${fmtShort(bx)}, Secant x* ≈ ${fmtShort(sx)}).`);
    }
    if (sec.summary!.classification === 'local-max' && bis.config.goal === 'min') {
      parts.push('Watch out: the point Secant found is a local maximum, not a minimum.');
    }
  } else if (bOk && !sOk && sec.status === 'CONVERGED' && sec.summary) {
    const kind = sec.summary.classification === 'inconclusive' ? 'a flat (saddle / inflection) point' : `a local ${sec.summary.classification === 'local-max' ? 'maximum' : 'minimum'}`;
    parts.push(`Only Bisection found the requested point (${bn} iterations). Secant converged in ${sn}, but to ${kind} at x ≈ ${fmtShort(sec.summary.x)}, so it gets no win.`);
  } else if (bOk && !sOk) {
    parts.push(`Only Bisection succeeded (${bn} iterations). Secant ended with ${label(sec.status)}: ${sec.message}`);
  } else if (!bOk && sOk) {
    parts.push(`Only Secant succeeded (${sn} iterations, x* ≈ ${fmtShort(sec.summary!.x)}). Bisection ended with ${label(bis.status)}: ${bis.message}`);
  } else {
    parts.push(`Neither method converged. Bisection: ${label(bis.status)}. Secant: ${label(sec.status)}.`);
  }
  return parts.join(' ');
}

export function label(status: string): string {
  return status.replace(/_/g, ' ');
}

export { isNum };

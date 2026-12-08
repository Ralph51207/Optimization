import type { BisectionRun, SecantRun } from '../engine/types';
import { short } from '../lib/format';

/** One or two plain sentences per step, generated from the actual numbers. */
export function narrate(run: BisectionRun | SecantRun | null, step: number): string {
  if (!run) return 'Set up a function and press START. I will explain every step here.';
  if (run.iterations.length === 0) return run.message;
  step = Math.max(0, Math.min(step, run.iterations.length));
  if (run.method === 'bisection') {
    const min = run.config.goal === 'min';
    if (step === 0) {
      const [da, db] = run.endpointDf;
      return `Start with the bracket [${short(run.config.a)}, ${short(run.config.b)}]. The slope is ${short(da, 4)} at a and ${short(db, 4)} at b, so the curve turns around somewhere in between: a ${min ? 'minimum' : 'maximum'} is trapped inside.`;
    }
    const it = run.iterations[step - 1];
    const slope = it.dfc > 0 ? 'positive, so the curve is still rising' : it.dfc < 0 ? 'negative, so the curve is still falling' : 'exactly zero';
    let s = `Midpoint c = ${short(it.c, 6)}. The slope there is ${slope}. `;
    if (it.decision === 'HIT') s += 'We landed exactly on a stationary point, so we stop.';
    else if (it.decision === 'LEFT') s += `The ${min ? 'minimum' : 'maximum'} must be to the left. Keep [${short(it.nextA, 6)}, ${short(it.nextB, 6)}], discard the right half.`;
    else s += `The ${min ? 'minimum' : 'maximum'} must be to the right. Keep [${short(it.nextA, 6)}, ${short(it.nextB, 6)}], discard the left half.`;
    if (step === run.iterations.length && run.status === 'CONVERGED') s += ` The stopping rule is satisfied (error bound ${short(it.errorBound, 3)}, |f′(c)| = ${short(Math.abs(it.dfc), 3)}), so we are done.`;
    return s;
  }
  const g = run.mode === 'optimize' ? 'slope' : 'function';
  if (step === 0) {
    return `Start from two guesses, x₀ = ${short(run.config.x0)} and x₁ = ${short(run.config.x1)}. Secant needs no bracket, just two points to draw a line through.`;
  }
  const it = run.iterations[step - 1];
  let s = `Draw a line through the last two ${g} values (at ${short(it.xPrev, 6)} and ${short(it.xCur, 6)}). It hits zero at x = ${short(it.xNext, 6)}, so that is our next guess.`;
  s += ` The step was ${short(it.error, 3)}.`;
  if (step === run.iterations.length) {
    if (run.status === 'CONVERGED') s += ' The stopping rule is now satisfied, so we stop.';
    else s += ` ${run.message}`;
  }
  return s;
}

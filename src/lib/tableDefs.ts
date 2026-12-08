import type { RunResult } from '../engine/types';

export interface TableDef {
  headers: string[];
  /** Raw numeric (or text) cells, row per iteration. */
  rows: (number | string)[][];
  /** Which columns are numeric (right-aligned, formatted). */
  numeric: boolean[];
}

/** One table definition feeds the on-screen table, CSV export and TSV copy. */
export function tableFor(run: RunResult): TableDef {
  if (run.method === 'bisection') {
    return {
      headers: ['n', 'a', 'b', 'c = (a+b)/2', "f′(c)", 'f(c)', '(b − a)/2', 'Decision'],
      numeric: [true, true, true, true, true, true, true, false],
      rows: run.iterations.map((it) => [it.n, it.a, it.b, it.c, it.dfc, it.fc, it.errorBound, it.decision]),
    };
  }
  const g = run.mode === 'optimize' ? 'f′' : 'f';
  return {
    headers: ['n', 'xₙ₋₁', 'xₙ', `${g}(xₙ₋₁)`, `${g}(xₙ)`, 'xₙ₊₁', 'f(xₙ₊₁)', '|xₙ₊₁ − xₙ|'],
    numeric: [true, true, true, true, true, true, true, true],
    rows: run.iterations.map((it) => [it.n, it.xPrev, it.xCur, it.gPrev, it.gCur, it.xNext, it.fNext, it.error]),
  };
}

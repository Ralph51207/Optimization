import { useMemo } from 'react';
import { useStore } from './store';
import { parseCached } from '../lib/parseCache';
import { parseNum } from '../lib/numbers';
import { polyToExpr, type ParseResult } from '../parser/parse';

export interface Problem {
  exprText: string;
  parsed: ParseResult;
  a: number;
  b: number;
  x0: number;
  x1: number;
  tol: number;
  maxIter: number;
  errors: {
    expr?: string;
    a?: string;
    b?: string;
    interval?: string;
    tol?: string;
    maxIter?: string;
    x0?: string;
    x1?: string;
    guesses?: string;
  };
  warnings: { tol?: string };
}

/** Derived, validated view of the shared inputs. */
export function useProblem(): Problem {
  const inputs = useStore((s) => s.inputs);
  return useMemo(() => {
    const exprText = inputs.inputTab === 'poly' ? polyToExpr(inputs.polyCoeffs.map((c) => parseNum(c) || 0)) : inputs.expr;
    const parsed = parseCached(exprText);
    const a = parseNum(inputs.a);
    const b = parseNum(inputs.b);
    const x0 = parseNum(inputs.x0);
    const x1 = parseNum(inputs.x1);
    const tol = parseNum(inputs.tol);
    const maxIter = parseNum(inputs.maxIter);
    const errors: Problem['errors'] = {};
    const warnings: Problem['warnings'] = {};
    if (!parsed.ok) errors.expr = parsed.error;
    if (!Number.isFinite(a)) errors.a = 'Enter a number, e.g. 0 or -pi.';
    if (!Number.isFinite(b)) errors.b = 'Enter a number, e.g. 5.';
    if (!errors.a && !errors.b && a >= b) errors.interval = 'Left endpoint must be smaller than right endpoint.';
    if (!Number.isFinite(tol) || tol <= 0) errors.tol = 'Tolerance must be a positive number, e.g. 1e-4.';
    else if (tol < 1e-14) warnings.tol = 'Below ~1e-14 the result may be limited by floating-point precision.';
    if (!Number.isFinite(maxIter) || maxIter < 1 || maxIter > 500 || !Number.isInteger(maxIter)) errors.maxIter = 'Use a whole number from 1 to 500.';
    if (!Number.isFinite(x0)) errors.x0 = 'Enter a number.';
    if (!Number.isFinite(x1)) errors.x1 = 'Enter a number.';
    if (!errors.x0 && !errors.x1 && x0 === x1) errors.guesses = 'x₀ and x₁ must be different, otherwise no secant line can be drawn.';
    return { exprText, parsed, a, b, x0, x1, tol, maxIter, errors, warnings };
  }, [inputs]);
}

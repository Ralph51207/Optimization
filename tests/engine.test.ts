import { describe, expect, it } from 'vitest';
import { compileFunction, exprToPoly, numericDerivative, polyToExpr } from '../src/parser/parse';
import {
  expectedBisectionIterations,
  findValidBracket,
  referenceAnswer,
  runBisection,
  runSecant,
  type FunctionBundle,
  type Goal,
} from '../src/engine';
import { PRESETS } from '../src/content/presets';

function fb(expr: string): FunctionBundle {
  const r = compileFunction(expr);
  if (!r.ok) throw new Error(r.error);
  return r.bundle;
}

const bis = (expr: string, a: number, b: number, goal: Goal = 'min', tol = 1e-6) =>
  runBisection(fb(expr), { fnText: expr, a, b, tol, maxIter: 200, criterion: 'halfwidth', goal });

const sec = (expr: string, x0: number, x1: number, goal: Goal = 'min', tol = 1e-6, mode: 'optimize' | 'root' = 'optimize') =>
  runSecant(fb(expr), { fnText: expr, x0, x1, tol, maxIter: 100, criterion: 'step', goal, mode });

describe('Bisection (optimization) known cases', () => {
  it('(x-2)^2 on [0,5] -> 2', () => {
    const r = bis('(x-2)^2', 0, 5);
    expect(r.status).toBe('CONVERGED');
    expect(r.summary!.x).toBeCloseTo(2, 5);
    expect(r.summary!.classification).toBe('local-min');
  });
  it('no false "more than one minimum" note when a grid point hits f-prime = 0 exactly', () => {
    expect(bis('(x-2)^2', 0, 5).notes.join(' ')).not.toMatch(/more than one/);
    expect(bis('x^2 + 10*sin(x)', -10, 10).notes.join(' ')).toMatch(/more than one/);
  });
  it('x^2 + 4x + 7 on [-5,2] -> -2', () => {
    expect(bis('x^2 + 4x + 7', -5, 2).summary!.x).toBeCloseTo(-2, 5);
  });
  it('x^4 - 3x^3 + 2 on [0,4] -> 2.25', () => {
    const r = bis('x^4 - 3x^3 + 2', 0, 4);
    expect(r.status).toBe('CONVERGED');
    expect(r.summary!.x).toBeCloseTo(2.25, 5);
  });
  it('cos(x) on [2,4] -> pi', () => {
    expect(bis('cos(x)', 2, 4).summary!.x).toBeCloseTo(Math.PI, 5);
  });
  it('cubic on [2,4] -> local min at 3', () => {
    const r = bis('x^3 - 6x^2 + 9x + 1', 2, 4);
    expect(r.summary!.x).toBeCloseTo(3, 5);
    expect(r.summary!.classification).toBe('local-min');
  });
  it('cubic on [0,2] with Minimize -> INVALID_BRACKET', () => {
    const r = bis('x^3 - 6x^2 + 9x + 1', 0, 2);
    expect(r.status).toBe('INVALID_BRACKET');
    expect(r.iterations).toHaveLength(0);
  });
  it('-(x-2)^2 on [0,5] Maximize -> 2', () => {
    const r = bis('-(x-2)^2', 0, 5, 'max');
    expect(r.status).toBe('CONVERGED');
    expect(r.summary!.x).toBeCloseTo(2, 5);
    expect(r.summary!.classification).toBe('local-max');
  });
});

describe('Secant known cases', () => {
  it('(x-2)^2 from 0,5 converges to 2 in very few steps (f\' is linear)', () => {
    const r = sec('(x-2)^2', 0, 5);
    expect(r.status).toBe('CONVERGED');
    expect(r.summary!.x).toBeCloseTo(2, 10);
    expect(r.iterations.length).toBeLessThanOrEqual(2);
  });
  it('cos(x) optimization from 2,4 -> pi', () => {
    const r = sec('cos(x)', 2, 4);
    expect(r.status).toBe('CONVERGED');
    expect(r.summary!.x).toBeCloseTo(Math.PI, 6);
  });
  it('root mode: x^2 - 2 from 1,2 -> sqrt 2', () => {
    const r = sec('x^2 - 2', 1, 2, 'min', 1e-10, 'root');
    expect(r.status).toBe('CONVERGED');
    expect(r.summary!.x).toBeCloseTo(Math.SQRT2, 9);
    expect(r.summary!.classification).toBe('n/a');
  });
  it('warns when it lands on a maximum while minimizing', () => {
    const r = sec('x^3 - 6x^2 + 9x + 1', 0, 1.5);
    expect(r.status).toBe('CONVERGED');
    expect(r.summary!.x).toBeCloseTo(1, 5);
    expect(r.summary!.classification).toBe('local-max');
    expect(r.notes.join(' ')).toMatch(/maximum, not a minimum/);
  });
});

describe('Failure handling', () => {
  it('invalid bracket never loops', () => {
    const r = bis('(x-2)^2', 3, 5);
    expect(r.status).toBe('INVALID_BRACKET');
    expect(r.evals.df).toBeLessThan(10);
  });
  it('identical g values -> FLAT_SECANT', () => {
    const r = sec('abs(x - 1)', -2, 3);
    expect(r.status).toBe('FLAT_SECANT');
  });
  it('x0 = x1 rejected', () => {
    expect(sec('x^2', 1, 1).status).toBe('INVALID_INPUT');
  });
  it('NaN / Infinity gives a typed failure, not an exception', () => {
    expect(() => bis('ln(x)', -1, 2)).not.toThrow();
    expect(bis('ln(x)', -1, 2).status).toBe('DOMAIN_ERROR');
    const r = sec('sqrt(x)', 1, 2, 'min', 1e-6, 'root');
    expect(['DOMAIN_ERROR', 'DIVERGED', 'CONVERGED']).toContain(r.status);
    expect(sec('1/x', -1, 1, 'min', 1e-6, 'root').status).not.toBe('CONVERGED');
  });
  it('a >= b and bad tolerance are INVALID_INPUT', () => {
    expect(bis('x^2', 2, 1).status).toBe('INVALID_INPUT');
    expect(runBisection(fb('x^2'), { fnText: '', a: -1, b: 1, tol: 0, maxIter: 50, criterion: 'halfwidth', goal: 'min' }).status).toBe('INVALID_INPUT');
  });
  it('max iterations reported', () => {
    const r = runBisection(fb('(x-2)^2'), { fnText: '', a: 0, b: 5, tol: 1e-12, maxIter: 5, criterion: 'halfwidth', goal: 'min' });
    expect(r.status).toBe('MAX_ITERATIONS');
    expect(r.iterations).toHaveLength(5);
  });
  it('divergence outside the safe window -> DIVERGED', () => {
    const r = runSecant(fb('atan(x)'), { fnText: '', x0: 2, x1: 3, tol: 1e-8, maxIter: 50, criterion: 'step', goal: 'min', mode: 'root', windowFactor: 100 });
    expect(['DIVERGED', 'FLAT_SECANT']).toContain(r.status);
  });
});

describe('Iteration count and derivatives', () => {
  it('Bisection iteration count matches floor(log2((b-a)/tol)) + 1 (±1)', () => {
    for (const [a, b, tol] of [[0, 5, 1e-6], [-5, 2, 1e-4], [2, 4, 1e-8], [0, 1, 1e-3]] as const) {
      const r = runBisection(fb('(x-0.3)^2 + x'), { fnText: '', a: -10 + a, b: 10 + b, tol, maxIter: 500, criterion: 'halfwidth', goal: 'min' });
      const expected = expectedBisectionIterations(-10 + a, 10 + b, tol);
      expect(Math.abs(r.iterations.length - expected)).toBeLessThanOrEqual(1);
    }
  });
  it('numerical derivative fallback agrees with symbolic within 1e-6', () => {
    const b = fb('x^3*sin(x) + exp(x/2)');
    const nd = numericDerivative(b.f);
    for (const x of [-2, -0.5, 0.3, 1.7, 3]) {
      expect(Math.abs(nd(x) - b.df(x))).toBeLessThan(1e-6 * Math.max(1, Math.abs(b.df(x))));
    }
  });
  it('reference minimizer for Versus is accurate to 1e-10', () => {
    expect(Math.abs(referenceAnswer(fb('cos(x)'), 2, 4, 'min') - Math.PI)).toBeLessThan(1e-10);
    expect(Math.abs(referenceAnswer(fb('exp(x) - 3x'), 0, 3, 'min') - Math.log(3))).toBeLessThan(1e-10);
  });
  it('find valid bracket proposes a bracket for the cubic on [0,4]', () => {
    const br = findValidBracket(fb('x^3 - 6x^2 + 9x + 1').df, 0, 4, 'min');
    expect(br).not.toBeNull();
    expect(br![0]).toBeLessThan(3);
    expect(br![1]).toBeGreaterThan(3);
    expect(bis('x^3 - 6x^2 + 9x + 1', br![0], br![1]).summary!.x).toBeCloseTo(3, 5);
  });
});

describe('Parser', () => {
  it('accepts the supported syntax', () => {
    for (const e of ['2x^3', 'sin(x) + cos(x)', 'e^x', 'exp(x)', 'ln(x)', 'log(x)', 'sqrt(x)', 'abs(x)', 'pi*x', 'tanh(x)', 'asin(x/2)']) {
      expect(compileFunction(e).ok, e).toBe(true);
    }
  });
  it('ln is natural log, log is base 10', () => {
    expect(fb('ln(x)').f(Math.E)).toBeCloseTo(1, 12);
    expect(fb('log(x)').f(1000)).toBeCloseTo(3, 12);
  });
  it('friendly error for 2xx', () => {
    const r = compileFunction('2xx');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/x\*x/);
  });
  it('rejects garbage without throwing', () => {
    for (const e of ['', '(', 'x +', 'foo(x)', 'y + 1', 'x = 2', 'sinx']) {
      const r = compileFunction(e);
      expect(r.ok, e).toBe(false);
    }
  });
  it('polynomial round trip', () => {
    expect(polyToExpr([1, -4, 4])).toBe('x^2 - 4*x + 4');
    expect(polyToExpr([-1, 0, 0, 2])).toBe('-x^3 + 2');
    expect(exprToPoly('x^4 - 3x^3 + 2')).toEqual([1, -3, 0, 0, 2]);
    expect(exprToPoly('sin(x)')).toBeNull();
  });
});

describe('Presets', () => {
  it('every preset parses and both methods return a status without throwing', () => {
    for (const p of PRESETS) {
      const b = fb(p.expr);
      const r1 = runBisection(b, { fnText: p.expr, a: p.a, b: p.b, tol: 1e-6, maxIter: 100, criterion: 'halfwidth', goal: 'min' });
      const r2 = runSecant(b, { fnText: p.expr, x0: p.x0, x1: p.x1, tol: 1e-6, maxIter: 100, criterion: 'step', goal: 'min', mode: 'optimize' });
      expect(r1.status).toBeTruthy();
      expect(r2.status).toBeTruthy();
    }
  });
});

describe('Versus scoring', () => {
  it('a Secant run that lands on a saddle while minimizing gets no win', async () => {
    const { scoreboard, verdict } = await import('../src/engine');
    const b = fb('x^4 - 3x^3 + 2');
    const r1 = runBisection(b, { fnText: '', a: 0, b: 4, tol: 1e-6, maxIter: 100, criterion: 'halfwidth', goal: 'min' });
    const r2 = runSecant(b, { fnText: '', x0: 0, x1: 4, tol: 1e-6, maxIter: 100, criterion: 'step', goal: 'min', mode: 'optimize' });
    expect(r2.status).toBe('CONVERGED');
    expect(scoreboard(r1, r2).fewestIterations).toBe('bisection');
    expect(verdict(r1, r2, 1e-6)).toMatch(/no win/);
  });
});

/** Pure engine types. No React, no DOM. */

export type RealFn = (x: number) => number;

export type Goal = 'min' | 'max';

export type RunStatus =
  | 'CONVERGED'
  | 'MAX_ITERATIONS'
  | 'INVALID_BRACKET'
  | 'FLAT_SECANT'
  | 'DIVERGED'
  | 'DOMAIN_ERROR'
  | 'INVALID_INPUT';

export type Classification = 'local-min' | 'local-max' | 'inconclusive' | 'n/a';

export type BisectionCriterion = 'halfwidth' | 'derivative' | 'either';
export type SecantCriterion = 'step' | 'residual' | 'either';
export type SecantMode = 'optimize' | 'root';

/** The function triple shared by both methods (parse once, use everywhere). */
export interface FunctionBundle {
  f: RealFn;
  df: RealFn;
  d2f: RealFn;
  /** 'symbolic' when math.js produced f', 'numerical' when central differences are used. */
  derivativeSource: 'symbolic' | 'numerical';
}

export interface BisectionConfig {
  fnText: string;
  a: number;
  b: number;
  tol: number;
  maxIter: number;
  criterion: BisectionCriterion;
  goal: Goal;
}

export interface SecantConfig {
  fnText: string;
  x0: number;
  x1: number;
  tol: number;
  maxIter: number;
  criterion: SecantCriterion;
  goal: Goal;
  mode: SecantMode;
  /** Width used for the divergence safe window (defaults to |x1 - x0|). */
  windowWidth?: number;
  /** Safe window multiplier (default 100). */
  windowFactor?: number;
}

export type BisectionDecision = 'LEFT' | 'RIGHT' | 'HIT';

export interface BisectionIteration {
  n: number;
  /** Bracket at the start of the iteration. */
  a: number;
  b: number;
  c: number;
  dfc: number;
  fc: number;
  /** (b - a) / 2 of the bracket at the start of the iteration: the max distance from c to the minimizer. */
  errorBound: number;
  decision: BisectionDecision;
  /** Bracket kept after the decision. */
  nextA: number;
  nextB: number;
}

export interface SecantIteration {
  n: number;
  xPrev: number;
  xCur: number;
  gPrev: number;
  gCur: number;
  xNext: number;
  fNext: number;
  gNext: number;
  /** |x_{n+1} - x_n| */
  error: number;
}

export interface RunSummary {
  iterations: number;
  x: number;
  fx: number;
  dfx: number;
  d2fx: number;
  /** Bisection: final half-width bound. Secant: last step size. */
  finalError: number;
  /** Bisection only. */
  finalInterval?: [number, number];
  classification: Classification;
}

interface RunBase {
  status: RunStatus;
  message: string;
  /** Extra non-blocking notes and warnings. */
  notes: string[];
  summary: RunSummary | null;
  evals: { f: number; df: number };
  derivativeSource: 'symbolic' | 'numerical';
}

export interface BisectionRun extends RunBase {
  method: 'bisection';
  mode: 'optimize';
  config: BisectionConfig;
  iterations: BisectionIteration[];
  /** Endpoint derivative values (useful for the invalid-bracket explanation). */
  endpointDf: [number, number];
}

export interface SecantRun extends RunBase {
  method: 'secant';
  mode: SecantMode;
  config: SecantConfig;
  iterations: SecantIteration[];
  /** Where the iterate escaped, when status is DIVERGED or DOMAIN_ERROR. */
  escapedAt?: number;
}

export type RunResult = BisectionRun | SecantRun;

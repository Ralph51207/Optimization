import type { BisectionRun, FunctionBundle, SecantRun } from '../engine/types';
import type { CurveSpec, Overlay, PanelSpec } from './Graph';
import { short } from '../lib/format';

interface CurveOpts {
  showDf: boolean;
  showD2f: boolean;
}

function baseCurves(fb: FunctionBundle, opts: CurveOpts): CurveSpec[] {
  const c: CurveSpec[] = [{ fn: fb.f, label: 'f(x)', color: 'paper', width: 2.75 }];
  if (opts.showDf) c.push({ fn: fb.df, label: "f′(x)", color: 'muted', width: 1.75, dashed: true, alpha: 1.6 });
  if (opts.showD2f) c.push({ fn: fb.d2f, label: "f″(x)", color: 'muted', width: 1.25, dashed: true, alpha: 1 });
  return c;
}

/** Bisection: bracket, discarded regions, midpoint, kept half, trail, final flag. */
export function bisectionPanels(run: BisectionRun | null, fb: FunctionBundle, step: number, a0: number, b0: number, opts: CurveOpts): PanelSpec[] {
  const overlays: Overlay[] = [];
  const iters = run?.iterations ?? [];
  const s = Math.min(step, iters.length);
  if (!run || s === 0) {
    overlays.push({ kind: 'band', x0: a0, x1: b0, alpha: 0.08 });
    if (run && run.status === 'INVALID_BRACKET') {
      overlays.push({ kind: 'point', x: a0, y: fb.f(a0), shape: 'square', tone: 'accent', filled: false, label: `f′(a) = ${short(run.endpointDf[0], 4)}` });
      overlays.push({ kind: 'point', x: b0, y: fb.f(b0), shape: 'square', tone: 'accent', filled: false, label: `f′(b) = ${short(run.endpointDf[1], 4)}` });
    }
  } else {
    const it = iters[s - 1];
    overlays.push({ kind: 'dim', x0: Math.min(a0, it.a), x1: it.a });
    overlays.push({ kind: 'dim', x0: it.b, x1: Math.max(b0, it.b) });
    overlays.push({ kind: 'band', x0: it.a, x1: it.b, alpha: 0.1 });
    overlays.push({ kind: 'vline', x: it.a, tone: 'accent', alpha: 0.45 });
    overlays.push({ kind: 'vline', x: it.b, tone: 'accent', alpha: 0.45 });
    // dim the half that is about to be discarded
    if (it.decision === 'LEFT') overlays.push({ kind: 'dim', x0: it.c, x1: it.b });
    if (it.decision === 'RIGHT') overlays.push({ kind: 'dim', x0: it.a, x1: it.c });
    overlays.push({
      kind: 'trail',
      pts: iters.slice(0, s).map((r) => ({ x: r.c, y: r.fc, n: r.n })),
      shape: 'square',
      tone: 'accent',
      connect: true,
    });
    overlays.push({ kind: 'vline', x: it.c, tone: 'accent', dashed: true, label: `c${s} = ${short(it.c, 6)}` });
    if (it.decision !== 'HIT') {
      overlays.push({ kind: 'arrow', x: it.c, dir: it.decision === 'LEFT' ? 'left' : 'right', label: it.decision === 'LEFT' ? 'keep left' : 'keep right', tone: 'accent' });
    }
    if (s === iters.length && run.status === 'CONVERGED' && run.summary) {
      overlays.push({ kind: 'flag', x: run.summary.x, y: run.summary.fx, label: `x* ≈ ${short(run.summary.x, 6)}`, tone: 'accent' });
    }
  }
  return [{ id: 'f', curves: baseCurves(fb, opts), overlays }];
}

function secantLine(it: { xPrev: number; xCur: number; gPrev: number; gCur: number; xNext: number }): Overlay {
  const xs = [it.xPrev, it.xCur, it.xNext].filter(Number.isFinite);
  const lo = Math.min(...xs);
  const hi = Math.max(...xs);
  const pad = (hi - lo) * 0.15 || 0.5;
  const slope = (it.gCur - it.gPrev) / (it.xCur - it.xPrev);
  const y = (x: number) => it.gCur + slope * (x - it.xCur);
  return { kind: 'segment', x1: lo - pad, y1: y(lo - pad), x2: hi + pad, y2: y(hi + pad), tone: 'paper', dashed: true, width: 1.75 };
}

/** Secant: dual panel in optimization mode (f on top, f′ with secant lines below). */
export function secantPanels(run: SecantRun | null, fb: FunctionBundle, step: number, x0: number, x1: number, mode: 'optimize' | 'root', opts: CurveOpts): PanelSpec[] {
  const iters = run?.iterations ?? [];
  const s = Math.min(step, iters.length);
  const g = mode === 'optimize' ? fb.df : fb.f;
  const gl = mode === 'optimize' ? 'f′' : 'f';
  const gOver: Overlay[] = [];
  const fOver: Overlay[] = [];

  const xsVisited = [x0, x1, ...iters.slice(0, s).map((r) => r.xNext)];
  if (s === 0) {
    gOver.push({ kind: 'point', x: x0, y: g(x0), shape: 'diamond', tone: 'paper', label: 'x₀' });
    gOver.push({ kind: 'point', x: x1, y: g(x1), shape: 'diamond', tone: 'paper', label: 'x₁' });
  } else {
    const it = iters[s - 1];
    gOver.push(secantLine(it));
    gOver.push({ kind: 'point', x: it.xPrev, y: it.gPrev, shape: 'diamond', tone: 'paper', filled: false, label: `x${sub(s - 1)}` });
    gOver.push({ kind: 'point', x: it.xCur, y: it.gCur, shape: 'diamond', tone: 'paper', label: `x${sub(s)}` });
    gOver.push({ kind: 'vline', x: it.xNext, tone: 'paper', dashed: true, alpha: 0.5, label: `x${sub(s + 1)} = ${short(it.xNext, 6)}` });
    gOver.push({ kind: 'point', x: it.xNext, y: 0, shape: 'circle', tone: 'accent', size: 9 });
  }
  const trail: Overlay = {
    kind: 'trail',
    pts: xsVisited.map((x, i) => ({ x, y: fb.f(x), n: i })),
    shape: 'diamond',
    tone: 'paper',
    dashed: true,
    connect: false,
  };
  const done = run && s === iters.length && run.status === 'CONVERGED' && run.summary;

  if (mode === 'optimize') {
    fOver.push(trail);
    if (done) fOver.push({ kind: 'flag', x: run!.summary!.x, y: run!.summary!.fx, label: `x* ≈ ${short(run!.summary!.x, 6)}`, tone: 'accent' });
    if (run?.escapedAt !== undefined) fOver.push({ kind: 'vline', x: run.escapedAt, tone: 'paper', dashed: true, label: 'escaped here' });
    return [
      { id: 'f', label: 'f(x)', curves: baseCurves(fb, { ...opts, showDf: false }), overlays: fOver },
      { id: 'g', label: `${gl}(x) with secant lines`, curves: [{ fn: g, label: `${gl}(x)`, color: 'paper', width: 2.25 }], overlays: gOver, includeZero: true },
    ];
  }
  if (done) gOver.push({ kind: 'flag', x: run!.summary!.x, y: 0, label: `root ≈ ${short(run!.summary!.x, 6)}`, tone: 'accent' });
  if (run?.escapedAt !== undefined) gOver.push({ kind: 'vline', x: run.escapedAt, tone: 'paper', dashed: true, label: 'escaped here' });
  return [{ id: 'f', curves: baseCurves(fb, opts), overlays: gOver, includeZero: true }];
}

/** Versus: both trails on f (top), bracket + secant line on f′ (bottom). */
export function versusPanels(bis: BisectionRun | null, sec: SecantRun | null, fb: FunctionBundle, step: number, a0: number, b0: number, x0: number, x1: number): PanelSpec[] {
  const top: Overlay[] = [];
  const bottom: Overlay[] = [];
  const bi = bis?.iterations ?? [];
  const si = sec?.iterations ?? [];
  const bs = Math.min(step, bi.length);
  const ss = Math.min(step, si.length);

  top.push({ kind: 'band', x0: a0, x1: b0, alpha: 0.05 });
  if (bs > 0) {
    const it = bi[bs - 1];
    top.push({ kind: 'band', x0: it.a, x1: it.b, alpha: 0.1 });
    bottom.push({ kind: 'band', x0: it.a, x1: it.b, alpha: 0.1 });
    bottom.push({ kind: 'point', x: it.c, y: it.dfc, shape: 'square', tone: 'accent' });
    top.push({ kind: 'trail', pts: bi.slice(0, bs).map((r) => ({ x: r.c, y: r.fc, n: r.n })), shape: 'square', tone: 'accent', connect: true });
  }
  const sx = [x0, x1, ...si.slice(0, ss).map((r) => r.xNext)];
  top.push({ kind: 'trail', pts: sx.map((x, i) => ({ x, y: fb.f(x), n: i })), shape: 'diamond', tone: 'paper', dashed: true, connect: false });
  if (ss > 0) {
    const it = si[ss - 1];
    bottom.push(secantLine(it));
    bottom.push({ kind: 'point', x: it.xCur, y: it.gCur, shape: 'diamond', tone: 'paper' });
    bottom.push({ kind: 'point', x: it.xPrev, y: it.gPrev, shape: 'diamond', tone: 'paper', filled: false });
  }
  if (bis && bs === bi.length && bis.status === 'CONVERGED' && bis.summary) {
    top.push({ kind: 'flag', x: bis.summary.x, y: bis.summary.fx, label: `Bisection ≈ ${short(bis.summary.x, 5)}`, tone: 'accent' });
  }
  if (sec && ss === si.length && sec.status === 'CONVERGED' && sec.summary) {
    const bx = bis && bs === bi.length && bis.status === 'CONVERGED' && bis.summary ? bis.summary.x : NaN;
    const same = Number.isFinite(bx) && Math.abs(bx - sec.summary.x) < 1e-3 * Math.max(1, Math.abs(bx));
    // When both land on the same point, one label is enough.
    top.push({ kind: 'point', x: sec.summary.x, y: sec.summary.fx, shape: 'diamond', tone: 'paper', size: 13, label: same ? undefined : `Secant ≈ ${short(sec.summary.x, 5)}` });
  }
  return [
    { id: 'f', label: 'f(x)', curves: [{ fn: fb.f, label: 'f(x)', color: 'paper', width: 2.75 }], overlays: top },
    { id: 'g', label: "f′(x)", curves: [{ fn: fb.df, label: "f′(x)", color: 'paper', width: 2, alpha: 0.75 }], overlays: bottom, includeZero: true },
  ];
}

const SUBS = '₀₁₂₃₄₅₆₇₈₉';
export function sub(n: number): string {
  return String(n)
    .split('')
    .map((d) => SUBS[Number(d)] ?? d)
    .join('');
}

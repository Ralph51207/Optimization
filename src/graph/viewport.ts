import type { RealFn } from '../engine/types';

export const INK = '#04201a';
export const PAPER = '#ffffff';
export const ACCENT = '#34d399';

export type ColorTok = 'accent' | 'paper' | 'muted';

export function color(tok: ColorTok, alpha = 1): string {
  const hex = tok === 'accent' ? ACCENT : PAPER;
  const a = tok === 'muted' ? alpha * 0.45 : alpha;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${a})`;
}

/** 1, 2, 5 x 10^k step close to `raw`. */
export function niceStep(raw: number): number {
  if (!(raw > 0) || !Number.isFinite(raw)) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const m = raw / p;
  const n = m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10;
  return n * p;
}

export function ticks(min: number, max: number, step: number): number[] {
  const out: number[] = [];
  if (!(step > 0)) return out;
  const start = Math.ceil(min / step) * step;
  for (let v = start, i = 0; v <= max && i < 400; v += step, i++) out.push(Math.abs(v) < step * 1e-9 ? 0 : v);
  return out;
}

export function tickLabel(v: number, step: number): string {
  if (v === 0) return '0';
  const a = Math.abs(v);
  if (a >= 1e6 || a < 1e-4) return v.toExponential(1);
  const decimals = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  return v.toFixed(Math.min(decimals, 8));
}

/** Robust y-range of fn over [x0, x1]: ignores asymptote spikes using quantiles. */
export function fitY(fns: RealFn[], x0: number, x1: number, includeZero = false): [number, number] {
  const vals: number[] = [];
  const N = 400;
  for (const fn of fns) {
    for (let i = 0; i <= N; i++) {
      const x = x0 + ((x1 - x0) * i) / N;
      let y: number;
      try {
        y = fn(x);
      } catch {
        y = NaN;
      }
      if (Number.isFinite(y)) vals.push(y);
    }
  }
  if (vals.length === 0) return [-5, 5];
  vals.sort((p, q) => p - q);
  const q = (t: number) => vals[Math.min(vals.length - 1, Math.max(0, Math.round(t * (vals.length - 1))))];
  let lo = vals[0];
  let hi = vals[vals.length - 1];
  const qlo = q(0.03);
  const qhi = q(0.97);
  const core = Math.max(qhi - qlo, 1e-9);
  if (hi - lo > 6 * core) {
    lo = Math.max(lo, qlo - core);
    hi = Math.min(hi, qhi + core);
  }
  if (includeZero) {
    lo = Math.min(lo, 0);
    hi = Math.max(hi, 0);
  }
  if (hi - lo < 1e-9) {
    const c = (hi + lo) / 2;
    const d = Math.max(1, Math.abs(c) * 0.5);
    return [c - d, c + d];
  }
  const pad = (hi - lo) * 0.14;
  return [lo - pad, hi + pad];
}

import type { RealFn } from '../engine/types';

/**
 * Canvas colors come from the page's CSS variables so the graph follows light/dark mode.
 *  - --graph-bg: graph background
 *  - --text:     main curve, Secant marks, labels
 *  - --accent:   Bisection marks and the answer marker
 */
export type ColorTok = 'accent' | 'paper' | 'muted';

type RGB = [number, number, number];
let palette: { bg: RGB; fg: RGB; accent: RGB } = { bg: [255, 255, 255], fg: [26, 29, 35], accent: [31, 86, 194] };

function parseColor(v: string, fallback: RGB): RGB {
  const s = v.trim();
  const hex = /^#([0-9a-f]{6})$/i.exec(s);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  return fallback;
}

/** Re-read the theme colors. Called before every draw, so a theme switch shows on the next frame. */
export function refreshPalette() {
  if (typeof document === 'undefined') return;
  const cs = getComputedStyle(document.documentElement);
  palette = {
    bg: parseColor(cs.getPropertyValue('--graph-bg'), palette.bg),
    fg: parseColor(cs.getPropertyValue('--text'), palette.fg),
    accent: parseColor(cs.getPropertyValue('--accent'), palette.accent),
  };
}

const rgba = (c: RGB, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

export function color(tok: ColorTok, alpha = 1): string {
  if (tok === 'accent') return rgba(palette.accent, alpha);
  if (tok === 'muted') return rgba(palette.fg, alpha * 0.45);
  return rgba(palette.fg, alpha);
}

export function bgColor(alpha = 1): string {
  return rgba(palette.bg, alpha);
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

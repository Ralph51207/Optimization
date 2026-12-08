import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { bgColor, color, refreshPalette } from './viewport';
import { useStore } from '../store/store';
import type { Shape } from './Graph';

export interface Series {
  name: string;
  errors: number[];
  tone: 'accent' | 'paper';
  dashed?: boolean;
  shape: Shape;
}

/** Error vs iteration on a log10 scale. */
export default function ConvergenceChart({ series, step, height = 260 }: { series: Series[]; step: number; height?: number }) {
  const wrap = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const [w, setW] = useState(600);
  const theme = useStore((s) => s.settings.theme);

  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.max(240, el.clientWidth)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const c = cv.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(w * dpr);
    c.height = Math.round(height * dpr);
    c.style.width = `${w}px`;
    c.style.height = `${height}px`;
    const ctx = c.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    refreshPalette();
    ctx.fillStyle = bgColor();
    ctx.fillRect(0, 0, w, height);

    const FLOOR = 1e-16;
    const all = series.flatMap((s) => s.errors).filter((e) => Number.isFinite(e)).map((e) => Math.max(e, FLOOR));
    const L = { l: 54, r: 16, t: 14, b: 32 };
    const PW = w - L.l - L.r;
    const PH = height - L.t - L.b;
    const n = Math.max(2, ...series.map((s) => s.errors.length));
    let lo = all.length ? Math.floor(Math.log10(Math.min(...all))) : -8;
    let hi = all.length ? Math.ceil(Math.log10(Math.max(...all))) : 1;
    if (hi - lo < 2) hi = lo + 2;
    lo = Math.max(lo, -16);
    const tx = (i: number) => L.l + ((i - 1) / Math.max(1, n - 1)) * PW;
    const ty = (e: number) => L.t + (1 - (Math.log10(Math.max(e, FLOOR)) - lo) / (hi - lo)) * PH;

    // grid
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.lineWidth = 1;
    const decStep = Math.max(1, Math.ceil((hi - lo) / 8));
    for (let d = lo; d <= hi; d += decStep) {
      const y = Math.round(ty(Math.pow(10, d))) + 0.5;
      ctx.strokeStyle = color('paper', 0.07);
      ctx.beginPath();
      ctx.moveTo(L.l, y);
      ctx.lineTo(w - L.r, y);
      ctx.stroke();
      ctx.fillStyle = color('paper', 0.5);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(`1e${d}`, L.l - 8, y);
    }
    const xs = Math.max(1, Math.ceil(n / 10));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let i = 1; i <= n; i += xs) {
      ctx.fillStyle = color('paper', 0.5);
      ctx.fillText(String(i), tx(i), height - L.b + 8);
    }
    ctx.strokeStyle = color('paper', 0.3);
    ctx.strokeRect(L.l + 0.5, L.t + 0.5, PW, PH);

    // current step
    if (step >= 1) {
      const x = Math.round(tx(Math.min(step, n))) + 0.5;
      ctx.strokeStyle = color('paper', 0.25);
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(x, L.t);
      ctx.lineTo(x, L.t + PH);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    for (const s of series) {
      const pts = s.errors.map((e, i) => ({ x: tx(i + 1), y: ty(e), ok: Number.isFinite(e) }));
      ctx.strokeStyle = color(s.tone);
      ctx.lineWidth = 2;
      ctx.setLineDash(s.dashed ? [7, 5] : []);
      ctx.beginPath();
      let pen = false;
      for (const p of pts) {
        if (!p.ok) {
          pen = false;
          continue;
        }
        if (pen) ctx.lineTo(p.x, p.y);
        else ctx.moveTo(p.x, p.y);
        pen = true;
      }
      ctx.stroke();
      ctx.setLineDash([]);
      pts.forEach((p, i) => {
        if (!p.ok) return;
        const active = i + 1 <= step;
        ctx.fillStyle = color(s.tone, active ? 1 : 0.25);
        ctx.strokeStyle = color(s.tone);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        if (s.shape === 'square') ctx.rect(p.x - 3.5, p.y - 3.5, 7, 7);
        else {
          ctx.moveTo(p.x, p.y - 5);
          ctx.lineTo(p.x + 5, p.y);
          ctx.lineTo(p.x, p.y + 5);
          ctx.lineTo(p.x - 5, p.y);
          ctx.closePath();
        }
        ctx.fill();
        ctx.stroke();
      });
    }
  }, [series, step, w, height, theme]);

  const desc = series.map((s) => `${s.name}: ${s.errors.length} iterations, final error ${s.errors.length ? s.errors[s.errors.length - 1].toExponential(2) : 'n/a'}`).join('; ');
  return (
    <div ref={wrap} className="conv-wrap">
      <canvas ref={cv} role="img" aria-label={`Convergence chart (log scale error vs iteration). ${desc}`} />
      <div className="legend">
        {series.map((s) => (
          <span key={s.name} className={`legend-item ${s.tone}`}>
            <span className={`legend-mark ${s.shape} ${s.dashed ? 'dashed' : ''}`} aria-hidden />
            {s.name}
          </span>
        ))}
        <span className="legend-note">Error is |xₙ − x_ref| on a log scale.</span>
      </div>
    </div>
  );
}

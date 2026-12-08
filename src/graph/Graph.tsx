import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { RealFn } from '../engine/types';
import { color, fitY, INK, niceStep, tickLabel, ticks, type ColorTok } from './viewport';
import { short } from '../lib/format';

export interface CurveSpec {
  fn: RealFn;
  label: string;
  color: ColorTok;
  width?: number;
  dashed?: boolean;
  alpha?: number;
}

export type Shape = 'square' | 'diamond' | 'circle';

export type Overlay =
  | { kind: 'band'; x0: number; x1: number; tone?: ColorTok; alpha?: number }
  | { kind: 'dim'; x0: number; x1: number }
  | { kind: 'vline'; x: number; tone: ColorTok; dashed?: boolean; label?: string; alpha?: number }
  | { kind: 'segment'; x1: number; y1: number; x2: number; y2: number; tone: ColorTok; dashed?: boolean; width?: number }
  | { kind: 'point'; x: number; y: number; shape: Shape; tone: ColorTok; filled?: boolean; label?: string; size?: number }
  | { kind: 'flag'; x: number; y: number; label: string; tone: ColorTok }
  | { kind: 'arrow'; x: number; dir: 'left' | 'right'; label: string; tone: ColorTok }
  | { kind: 'trail'; pts: { x: number; y: number; n: number }[]; shape: Shape; tone: ColorTok; dashed?: boolean; connect?: boolean };

export interface PanelSpec {
  id: string;
  label?: string;
  curves: CurveSpec[];
  overlays: Overlay[];
  includeZero?: boolean;
}

interface Props {
  panels: PanelSpec[];
  /** x range to fit to when fitKey changes. */
  fitRange: [number, number];
  fitKey: string;
  fitNonce?: number;
  handles?: { a: number; b: number; onChange: (a: number, b: number) => void };
  onPick?: (x: number, shift: boolean) => void;
  pickHint?: string;
  ariaLabel: string;
  height?: number;
}

interface View {
  xMin: number;
  xMax: number;
  ys: [number, number][];
}

type Drag =
  | { mode: 'pan'; panel: number; sx: number; sy: number; view: View; moved: boolean; shift: boolean }
  | { mode: 'handle'; which: 'a' | 'b' }
  | { mode: 'pinch'; d0: number; cx: number; view: View };

const FONT = '11px "JetBrains Mono", ui-monospace, monospace';

export default function Graph({ panels, fitRange, fitKey, fitNonce = 0, handles, onPick, pickHint, ariaLabel, height = 420 }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 600, h: height });
  const view = useRef<View>({ xMin: -5, xMax: 5, ys: [[-5, 5]] });
  const initialView = useRef<View | null>(null);
  const hover = useRef<{ px: number; py: number } | null>(null);
  const drag = useRef<Drag | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const raf = useRef(0);
  const props = useRef({ panels, handles, onPick });
  props.current = { panels, handles, onPick };

  // ---------- geometry ----------
  const layout = useCallback(() => {
    const n = props.current.panels.length;
    const gap = n > 1 ? 10 : 0;
    const bottomAxis = 22;
    const ph = (size.h - bottomAxis - gap * (n - 1)) / n;
    return props.current.panels.map((_, i) => ({ top: i * (ph + gap), h: ph }));
  }, [size.h]);

  const fit = useCallback(
    (store = false) => {
      const [a, b] = fitRange;
      const lo = Number.isFinite(a) ? a : -5;
      const hi = Number.isFinite(b) && b > lo ? b : lo + 10;
      const m = (hi - lo) * 0.12;
      const xMin = lo - m;
      const xMax = hi + m;
      const ys = props.current.panels.map((p) =>
        fitY(
          p.curves.filter((c) => !c.dashed || p.curves.length === 1).slice(0, 1).map((c) => c.fn),
          lo,
          hi,
          p.includeZero,
        ),
      );
      view.current = { xMin, xMax, ys };
      if (store) initialView.current = { xMin, xMax, ys: ys.map((y) => [...y] as [number, number]) };
    },
    [fitRange],
  );

  // ---------- drawing ----------
  const draw = useCallback(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const W = size.w;
    const H = size.h;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const { panels, handles } = props.current;
    if (view.current.ys.length !== panels.length) fit();
    const v = view.current;
    const rects = layout();
    const xr = v.xMax - v.xMin;
    const toPx = (x: number) => ((x - v.xMin) / xr) * W;
    const xStep = niceStep(xr / Math.max(2, W / 90));

    panels.forEach((panel, pi) => {
      const { top, h } = rects[pi];
      const [yMin, yMax] = v.ys[pi];
      const yr = yMax - yMin;
      const toPy = (y: number) => top + (1 - (y - yMin) / yr) * h;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, top, W, h);
      ctx.clip();
      ctx.fillStyle = INK;
      ctx.fillRect(0, top, W, h);
      ctx.fillStyle = color('paper', 0.02);
      ctx.fillRect(0, top, W, h);

      // grid
      const yStep = niceStep(yr / Math.max(2, h / 60));
      ctx.lineWidth = 1;
      ctx.strokeStyle = color('paper', 0.035);
      ctx.beginPath();
      for (const x of ticks(v.xMin, v.xMax, xStep / 5)) {
        const px = Math.round(toPx(x)) + 0.5;
        ctx.moveTo(px, top);
        ctx.lineTo(px, top + h);
      }
      for (const y of ticks(yMin, yMax, yStep / 5)) {
        const py = Math.round(toPy(y)) + 0.5;
        ctx.moveTo(0, py);
        ctx.lineTo(W, py);
      }
      ctx.stroke();
      ctx.strokeStyle = color('paper', 0.08);
      ctx.beginPath();
      for (const x of ticks(v.xMin, v.xMax, xStep)) {
        const px = Math.round(toPx(x)) + 0.5;
        ctx.moveTo(px, top);
        ctx.lineTo(px, top + h);
      }
      for (const y of ticks(yMin, yMax, yStep)) {
        const py = Math.round(toPy(y)) + 0.5;
        ctx.moveTo(0, py);
        ctx.lineTo(W, py);
      }
      ctx.stroke();
      // axes
      ctx.strokeStyle = color('paper', 0.4);
      ctx.beginPath();
      if (yMin < 0 && yMax > 0) {
        const py = Math.round(toPy(0)) + 0.5;
        ctx.moveTo(0, py);
        ctx.lineTo(W, py);
      }
      if (v.xMin < 0 && v.xMax > 0) {
        const px = Math.round(toPx(0)) + 0.5;
        ctx.moveTo(px, top);
        ctx.lineTo(px, top + h);
      }
      ctx.stroke();

      // y labels
      ctx.font = FONT;
      ctx.fillStyle = color('paper', 0.5);
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      for (const y of ticks(yMin, yMax, yStep)) {
        const py = toPy(y);
        // keep clear of the panel edges and the zoom buttons in the top-left corner
        if (py < top + (pi === 0 ? 50 : 18) || py > top + h - 8) continue;
        ctx.fillText(tickLabel(y, yStep), 6, py - 7);
      }

      // background overlays
      for (const o of panel.overlays) {
        if (o.kind === 'dim') {
          const x0 = toPx(o.x0);
          const x1 = toPx(o.x1);
          ctx.fillStyle = 'rgba(0,0,0,0.38)';
          ctx.fillRect(Math.min(x0, x1), top, Math.abs(x1 - x0), h);
        } else if (o.kind === 'band') {
          const x0 = toPx(o.x0);
          const x1 = toPx(o.x1);
          ctx.fillStyle = color(o.tone ?? 'accent', o.alpha ?? 0.09);
          ctx.fillRect(Math.min(x0, x1), top, Math.abs(x1 - x0), h);
        }
      }

      // curves
      for (const c of panel.curves) {
        ctx.save();
        ctx.strokeStyle = color(c.color, c.alpha ?? 1);
        ctx.lineWidth = c.width ?? 2.5;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        if (c.dashed) ctx.setLineDash([7, 6]);
        ctx.beginPath();
        let pen = false;
        let prevPy = NaN;
        let prevX = NaN;
        let prevY = NaN;
        const step = 1;
        for (let i = 0; i <= W; i += step) {
          const x = v.xMin + (i / W) * xr;
          const y = c.fn(x);
          if (!Number.isFinite(y)) {
            pen = false;
            continue;
          }
          const py = toPy(y);
          if (pen && Math.abs(py - prevPy) > 24) {
            // Large jump between neighbouring pixels: refine the gap. If it does not shrink,
            // it is a discontinuity or asymptote, so lift the pen instead of drawing a vertical slash.
            let lo = prevX;
            let hi = x;
            let ylo = prevY;
            let yhi = y;
            for (let k = 0; k < 12; k++) {
              const mx = (lo + hi) / 2;
              const ym = c.fn(mx);
              if (!Number.isFinite(ym)) {
                ylo = NaN;
                break;
              }
              if (Math.abs(ym - ylo) > Math.abs(yhi - ym)) {
                hi = mx;
                yhi = ym;
              } else {
                lo = mx;
                ylo = ym;
              }
            }
            const gap = Math.abs(toPy(yhi) - toPy(ylo));
            if (!Number.isFinite(ylo) || gap > Math.abs(py - prevPy) * 0.5) pen = false;
          }
          const cy = Math.max(top - 2 * h, Math.min(top + 3 * h, py));
          if (!pen) {
            ctx.moveTo(i, cy);
            pen = true;
          } else ctx.lineTo(i, cy);
          prevPy = py;
          prevX = x;
          prevY = y;
        }
        ctx.stroke();
        ctx.restore();
      }

      // foreground overlays
      for (const o of panel.overlays) drawOverlay(ctx, o, toPx, toPy, top, h, W);

      // panel label
      if (panel.label) {
        ctx.font = '600 12px Inter, system-ui, sans-serif';
        const tw = ctx.measureText(panel.label).width;
        const lx = pi === 0 ? W - tw - 22 : 52;
        ctx.fillStyle = INK;
        roundRect(ctx, lx, top + 8, tw + 14, 22, 6);
        ctx.fill();
        ctx.strokeStyle = color('paper', 0.2);
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = color('paper', 0.85);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(panel.label, lx + 7, top + 19.5);
      }

      // handles on the first panel
      if (pi === 0 && handles) {
        for (const [which, hx] of [['a', handles.a], ['b', handles.b]] as const) {
          if (!Number.isFinite(hx)) continue;
          const px = Math.round(toPx(hx)) + 0.5;
          ctx.save();
          ctx.strokeStyle = color('accent', 0.8);
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(px, top);
          ctx.lineTo(px, top + h);
          ctx.stroke();
          ctx.restore();
          const ky = top + h - 18;
          ctx.fillStyle = color('accent');
          roundRect(ctx, px - 11, ky - 11, 22, 22, 11);
          ctx.fill();
          ctx.fillStyle = INK;
          ctx.font = '700 12px Inter, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(which, px, ky + 0.5);
        }
      }

      // hover
      const hv = hover.current;
      if (hv && !drag.current) {
        const hx = v.xMin + (hv.px / W) * xr;
        ctx.strokeStyle = color('paper', 0.25);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(Math.round(hv.px) + 0.5, top);
        ctx.lineTo(Math.round(hv.px) + 0.5, top + h);
        ctx.stroke();
        for (const c of panel.curves) {
          const y = c.fn(hx);
          if (!Number.isFinite(y)) continue;
          const py = toPy(y);
          if (py < top || py > top + h) continue;
          ctx.fillStyle = color(c.color);
          ctx.beginPath();
          ctx.arc(hv.px, py, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // panel border
      ctx.strokeStyle = color('paper', 0.08);
      ctx.lineWidth = 1;
      ctx.strokeRect(0.5, top + 0.5, W - 1, h - 1);
    });

    // shared x labels
    const bottom = rects[rects.length - 1].top + rects[rects.length - 1].h;
    ctx.font = FONT;
    ctx.fillStyle = color('paper', 0.5);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const x of ticks(v.xMin, v.xMax, xStep)) {
      const px = toPx(x);
      if (px < 14 || px > W - 14) continue;
      ctx.fillText(tickLabel(x, xStep), px, bottom + 6);
    }

    // tooltip
    const hv = hover.current;
    if (hv && !drag.current) {
      const hx = v.xMin + (hv.px / W) * xr;
      const lines = [`x = ${short(hx, 6)}`];
      for (const p of panels) for (const c of p.curves) lines.push(`${c.label} = ${short(c.fn(hx), 6)}`);
      ctx.font = FONT;
      const tw = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 20;
      const th = lines.length * 17 + 12;
      let tx = hv.px + 14;
      let ty = hv.py + 14;
      if (tx + tw > W - 4) tx = hv.px - tw - 14;
      if (ty + th > H - 4) ty = hv.py - th - 14;
      ctx.fillStyle = 'rgba(2,16,12,0.94)';
      roundRect(ctx, tx, ty, tw, th, 8);
      ctx.fill();
      ctx.strokeStyle = color('paper', 0.18);
      ctx.stroke();
      ctx.fillStyle = color('paper', 0.92);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      lines.forEach((l, i) => ctx.fillText(l, tx + 10, ty + 8 + i * 17));
    }
  }, [size, layout, fit]);

  const schedule = useCallback(() => {
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(draw);
  }, [draw]);

  // ---------- sizing ----------
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = Math.max(200, Math.floor(el.clientWidth));
      setSize((s) => (s.w === w && s.h === height ? s : { w, h: height }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [height]);

  useLayoutEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(size.w * dpr);
    cv.height = Math.round(size.h * dpr);
    cv.style.width = `${size.w}px`;
    cv.style.height = `${size.h}px`;
    draw();
  }, [size, draw]);

  // refit on key change (new function / run) and on F
  useEffect(() => {
    fit(true);
    schedule();
  }, [fitKey, panels.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (fitNonce) {
      fit();
      schedule();
    }
  }, [fitNonce]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    schedule();
  }, [panels, handles, schedule]);

  // ---------- interaction ----------
  const panelAt = (py: number) => {
    const rects = layout();
    for (let i = 0; i < rects.length; i++) if (py >= rects[i].top && py <= rects[i].top + rects[i].h + 5) return i;
    return rects.length - 1;
  };
  const toX = (px: number) => view.current.xMin + (px / size.w) * (view.current.xMax - view.current.xMin);
  const local = (e: { clientX: number; clientY: number }) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { px: e.clientX - r.left, py: e.clientY - r.top };
  };

  const zoomAt = (px: number, py: number, factor: number, yAlso = true) => {
    const v = view.current;
    const cx = toX(px);
    const nxMin = cx - (cx - v.xMin) * factor;
    const nxMax = cx + (v.xMax - cx) * factor;
    if (nxMax - nxMin < 1e-12 || nxMax - nxMin > 1e9) return;
    const pi = panelAt(py);
    const rects = layout();
    const ys = v.ys.map((yr, i) => {
      if (!yAlso || i !== pi) return yr;
      const { top, h } = rects[i];
      const cy = yr[0] + (1 - (py - top) / h) * (yr[1] - yr[0]);
      return [cy - (cy - yr[0]) * factor, cy + (yr[1] - cy) * factor] as [number, number];
    });
    view.current = { xMin: nxMin, xMax: nxMax, ys };
    schedule();
  };

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const { px, py } = local(e);
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      zoomAt(px, py, Math.pow(1.0015, Math.max(-300, Math.min(300, dy))));
    };
    cv.addEventListener('wheel', onWheel, { passive: false });
    return () => cv.removeEventListener('wheel', onWheel);
  });

  const hitHandle = (px: number, py: number): 'a' | 'b' | null => {
    const h = props.current.handles;
    if (!h) return null;
    const rects = layout();
    if (py > rects[0].top + rects[0].h) return null;
    const v = view.current;
    const toPx = (x: number) => ((x - v.xMin) / (v.xMax - v.xMin)) * size.w;
    const da = Math.abs(toPx(h.a) - px);
    const db = Math.abs(toPx(h.b) - px);
    const nearKnob = py > rects[0].top + rects[0].h - 34;
    const lim = nearKnob ? 14 : 6;
    if (da <= lim && da <= db) return 'a';
    if (db <= lim) return 'b';
    return null;
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const { px, py } = local(e);
    pointers.current.set(e.pointerId, { x: px, y: py });
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    if (pointers.current.size === 2) {
      const [p1, p2] = [...pointers.current.values()];
      drag.current = { mode: 'pinch', d0: Math.hypot(p1.x - p2.x, p1.y - p2.y), cx: (p1.x + p2.x) / 2, view: { ...view.current, ys: view.current.ys.map((y) => [...y] as [number, number]) } };
      return;
    }
    const hit = hitHandle(px, py);
    if (hit) {
      drag.current = { mode: 'handle', which: hit };
    } else {
      drag.current = { mode: 'pan', panel: panelAt(py), sx: px, sy: py, view: { ...view.current, ys: view.current.ys.map((y) => [...y] as [number, number]) }, moved: false, shift: e.shiftKey };
    }
    schedule();
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const { px, py } = local(e);
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: px, y: py });
    const d = drag.current;
    const cv = canvasRef.current!;
    if (!d) {
      hover.current = e.pointerType === 'touch' ? null : { px, py };
      cv.style.cursor = hitHandle(px, py) ? 'ew-resize' : props.current.onPick ? 'crosshair' : 'grab';
      schedule();
      return;
    }
    if (d.mode === 'pinch') {
      const pts = [...pointers.current.values()];
      if (pts.length < 2) return;
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (dist < 5) return;
      const f = d.d0 / dist;
      const s = d.view;
      const cx = s.xMin + (d.cx / size.w) * (s.xMax - s.xMin);
      view.current = { xMin: cx - (cx - s.xMin) * f, xMax: cx + (s.xMax - cx) * f, ys: s.ys.map((y) => { const c = (y[0] + y[1]) / 2; return [c - (c - y[0]) * f, c + (y[1] - c) * f] as [number, number]; }) };
      schedule();
      return;
    }
    if (d.mode === 'handle') {
      const h = props.current.handles!;
      const v = view.current;
      const res = (v.xMax - v.xMin) / size.w;
      const digits = Math.max(0, -Math.floor(Math.log10(res)));
      const x = Number(toX(px).toFixed(Math.min(digits, 10)));
      if (d.which === 'a') h.onChange(Math.min(x, h.b - res * 4), h.b);
      else h.onChange(h.a, Math.max(x, h.a + res * 4));
      return;
    }
    const dxp = px - d.sx;
    const dyp = py - d.sy;
    if (Math.abs(dxp) + Math.abs(dyp) > 4) d.moved = true;
    if (!d.moved) return;
    cv.style.cursor = 'grabbing';
    const s = d.view;
    const xr = s.xMax - s.xMin;
    const dx = (dxp / size.w) * xr;
    const rects = layout();
    view.current = {
      xMin: s.xMin - dx,
      xMax: s.xMax - dx,
      ys: s.ys.map((y, i) => {
        if (i !== d.panel) return y;
        const dy = (dyp / rects[i].h) * (y[1] - y[0]);
        return [y[0] + dy, y[1] + dy] as [number, number];
      }),
    };
    hover.current = null;
    schedule();
  };

  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    const d = drag.current;
    if (d && d.mode === 'pan' && !d.moved && props.current.onPick) {
      const { px } = local(e);
      props.current.onPick(toX(px), d.shift || e.shiftKey);
    }
    if (pointers.current.size === 0) drag.current = null;
    else if (d?.mode === 'pinch') drag.current = null;
    canvasRef.current!.style.cursor = props.current.onPick ? 'crosshair' : 'grab';
    schedule();
  };

  const onLeave = () => {
    hover.current = null;
    schedule();
  };

  const btn = (label: string, aria: string, fn: () => void) => (
    <button type="button" className="graph-btn" aria-label={aria} title={aria} onClick={fn}>
      {label}
    </button>
  );

  return (
    <>
    <div className="graph-wrap" ref={wrapRef} style={{ height }}>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={ariaLabel}
        className="graph-canvas"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={onLeave}
      />
      <div className="graph-tools">
        {btn('+', 'Zoom in', () => zoomAt(size.w / 2, layout()[0].h / 2, 1 / 1.4, false))}
        {btn('−', 'Zoom out', () => zoomAt(size.w / 2, layout()[0].h / 2, 1.4, false))}
        {btn('FIT', 'Fit to interval', () => { fit(); schedule(); })}
        {btn('RESET', 'Reset view', () => {
          if (initialView.current) view.current = { ...initialView.current, ys: initialView.current.ys.map((y) => [...y] as [number, number]) };
          else fit();
          schedule();
        })}
      </div>
    </div>
    {pickHint && <p className="graph-hint">{pickHint}</p>}
    </>
  );
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function marker(ctx: CanvasRenderingContext2D, shape: Shape, x: number, y: number, s: number, filled: boolean) {
  ctx.beginPath();
  if (shape === 'square') ctx.rect(x - s / 2, y - s / 2, s, s);
  else if (shape === 'diamond') {
    const d = s * 0.68;
    ctx.moveTo(x, y - d);
    ctx.lineTo(x + d, y);
    ctx.lineTo(x, y + d);
    ctx.lineTo(x - d, y);
    ctx.closePath();
  } else ctx.arc(x, y, s / 2, 0, Math.PI * 2);
  if (filled) ctx.fill();
  ctx.stroke();
}

function drawOverlay(
  ctx: CanvasRenderingContext2D,
  o: Overlay,
  toPx: (x: number) => number,
  toPy: (y: number) => number,
  top: number,
  h: number,
  W: number,
) {
  const ok = (...v: number[]) => v.every(Number.isFinite);
  ctx.save();
  switch (o.kind) {
    case 'vline': {
      if (!ok(o.x)) break;
      const px = Math.round(toPx(o.x)) + 0.5;
      ctx.strokeStyle = color(o.tone, o.alpha ?? 0.7);
      ctx.lineWidth = 1.5;
      if (o.dashed) ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(px, top);
      ctx.lineTo(px, top + h);
      ctx.stroke();
      if (o.label) {
        ctx.font = FONT;
        ctx.fillStyle = color(o.tone, 0.95);
        ctx.textAlign = px > W - 80 ? 'right' : 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(o.label, px + (px > W - 80 ? -6 : 6), top + 10);
      }
      break;
    }
    case 'segment': {
      if (!ok(o.x1, o.y1, o.x2, o.y2)) break;
      ctx.strokeStyle = color(o.tone, 0.95);
      ctx.lineWidth = o.width ?? 1.75;
      if (o.dashed) ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(toPx(o.x1), clampY(toPy(o.y1), top, h));
      ctx.lineTo(toPx(o.x2), clampY(toPy(o.y2), top, h));
      ctx.stroke();
      break;
    }
    case 'point': {
      if (!ok(o.x, o.y)) break;
      const px = toPx(o.x);
      const py = toPy(o.y);
      if (py < top - 20 || py > top + h + 20) break;
      ctx.strokeStyle = color(o.tone);
      ctx.fillStyle = color(o.tone);
      ctx.lineWidth = 2;
      marker(ctx, o.shape, px, py, o.size ?? 10, o.filled ?? true);
      if (o.label) {
        ctx.font = FONT;
        ctx.fillStyle = color('paper', 0.9);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText(o.label, px + 9, py - 6);
      }
      break;
    }
    case 'flag': {
      if (!ok(o.x, o.y)) break;
      const px = toPx(o.x);
      const py = clampY(toPy(o.y), top + 40, h - 40);
      ctx.strokeStyle = color(o.tone);
      ctx.fillStyle = color(o.tone);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px, py - 34);
      ctx.stroke();
      ctx.font = '600 12px "JetBrains Mono", monospace';
      const tw = ctx.measureText(o.label).width + 14;
      const left = px + tw + 4 > W ? px - tw : px;
      roundRect(ctx, left, py - 34, tw, 20, 4);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(o.label, left + 7, py - 23.5);
      ctx.beginPath();
      ctx.fillStyle = color(o.tone);
      ctx.arc(px, py, 4.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'arrow': {
      if (!ok(o.x)) break;
      const px = toPx(o.x);
      const y = top + 44;
      const len = 46;
      const end = o.dir === 'left' ? px - len : px + len;
      ctx.strokeStyle = color(o.tone);
      ctx.fillStyle = color(o.tone);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, y);
      ctx.lineTo(end, y);
      ctx.stroke();
      ctx.beginPath();
      const s = o.dir === 'left' ? 1 : -1;
      ctx.moveTo(end, y);
      ctx.lineTo(end + 7 * s, y - 5);
      ctx.lineTo(end + 7 * s, y + 5);
      ctx.closePath();
      ctx.fill();
      ctx.font = '600 11px Inter, system-ui, sans-serif';
      ctx.textAlign = o.dir === 'left' ? 'right' : 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(o.label, o.dir === 'left' ? px - 4 : px + 4, y - 7);
      break;
    }
    case 'trail': {
      const pts = o.pts.filter((p) => ok(p.x, p.y));
      if (!pts.length) break;
      const P = pts.map((p) => ({ x: toPx(p.x), y: toPy(p.y), n: p.n }));
      if (o.connect && P.length > 1) {
        ctx.strokeStyle = color(o.tone, 0.45);
        ctx.lineWidth = 1.25;
        if (o.dashed) ctx.setLineDash([4, 4]);
        ctx.beginPath();
        P.forEach((p, i) => (i ? ctx.lineTo(p.x, clampY(p.y, top, h)) : ctx.moveTo(p.x, clampY(p.y, top, h))));
        ctx.stroke();
        ctx.setLineDash([]);
      }
      let minGap = Infinity;
      for (let i = 1; i < P.length; i++) minGap = Math.min(minGap, Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y));
      const showNums = minGap > 18;
      ctx.lineWidth = 1.5;
      P.forEach((p, i) => {
        if (p.y < top - 10 || p.y > top + h + 10) return;
        const last = i === P.length - 1;
        ctx.strokeStyle = color(o.tone, last ? 1 : 0.75);
        ctx.fillStyle = color(o.tone, last ? 1 : 0.3);
        marker(ctx, o.shape, p.x, p.y, last ? 9 : 7, true);
        if (showNums) {
          ctx.font = '10px "JetBrains Mono", monospace';
          ctx.fillStyle = color('paper', 0.75);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillText(String(p.n), p.x, p.y + 8);
        }
      });
      break;
    }
  }
  ctx.restore();
}

function clampY(py: number, top: number, h: number) {
  return Math.max(top - 2 * h, Math.min(top + 3 * h, py));
}

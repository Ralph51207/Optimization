export function fmt(v: number | undefined | null, decimals = 6, sci = false): string {
  if (v === undefined || v === null || Number.isNaN(v)) return '—';
  if (v === Infinity) return '∞';
  if (v === -Infinity) return '-∞';
  if (v === 0) return (0).toFixed(decimals);
  const a = Math.abs(v);
  if (sci && (a < 1e-3 || a >= 1e7)) return v.toExponential(Math.max(1, Math.min(decimals, 10)));
  if (a >= 1e12) return v.toExponential(Math.min(decimals, 8));
  const s = v.toFixed(decimals);
  // Very small values would collapse to 0.000000: show them in exponent form instead.
  if (Number(s) === 0) return v.toExponential(Math.max(1, Math.min(decimals, 4)));
  return s;
}

/** Short label for axis ticks / hover. */
export function short(v: number, digits = 5): string {
  if (!Number.isFinite(v)) return '—';
  if (v === 0) return '0';
  const a = Math.abs(v);
  if (a >= 1e6 || a < 1e-4) return v.toExponential(2);
  return String(Number(v.toPrecision(digits)));
}

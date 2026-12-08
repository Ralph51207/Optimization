import { compileFunction } from '../parser/parse';

/** Parse a numeric field. Accepts plain numbers, 1e-4, and constant expressions like pi/2 or sqrt(2). */
export function parseNum(text: string): number {
  const t = (text ?? '').trim();
  if (!t) return NaN;
  const n = Number(t);
  if (Number.isFinite(n)) return n;
  if (/x/i.test(t.replace(/exp/gi, ''))) return NaN;
  const r = compileFunction(t);
  if (!r.ok) return NaN;
  const v = r.bundle.f(0);
  return Number.isFinite(v) ? v : NaN;
}

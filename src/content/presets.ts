export type Category = 'Polynomial' | 'Trigonometric' | 'Exponential' | 'Mixed' | 'Non-smooth';

export interface Preset {
  id: string;
  expr: string;
  a: number;
  b: number;
  x0: number;
  x1: number;
  note: string;
  category: Category;
  trap?: boolean;
}

export const CATEGORIES: Category[] = ['Polynomial', 'Trigonometric', 'Exponential', 'Mixed', 'Non-smooth'];

export const PRESETS: Preset[] = [
  { id: 'parabola', expr: '(x-2)^2', a: 0, b: 5, x0: 0, x1: 5, note: 'Simplest parabola, minimum at x = 2.', category: 'Polynomial' },
  { id: 'quad', expr: 'x^2 + 4x + 7', a: -5, b: 2, x0: -5, x1: 2, note: 'Shifted parabola, minimum at x = -2.', category: 'Polynomial' },
  { id: 'quartic', expr: 'x^4 - 3x^3 + 2', a: 0, b: 4, x0: 0, x1: 4, note: 'Quartic with a non-obvious minimum at x = 2.25 (and a flat inflection at 0).', category: 'Polynomial' },
  { id: 'cubic', expr: 'x^3 - 6x^2 + 9x + 1', a: 0, b: 4, x0: 0, x1: 4, note: 'Local max at 1, local min at 3. [0, 4] is not a valid bracket: shows why the interval matters.', category: 'Polynomial' },
  { id: 'cos', expr: 'cos(x)', a: 2, b: 4, x0: 2, x1: 4, note: 'Minimum at x = π.', category: 'Trigonometric' },
  { id: 'sin', expr: 'sin(x)', a: 3, b: 6, x0: 3, x1: 6, note: 'Minimum at x = 3π/2 ≈ 4.712.', category: 'Trigonometric' },
  { id: 'xexp', expr: '-x*exp(-x)', a: 0, b: 4, x0: 0, x1: 4, note: 'x·e^(-x) flipped so its peak becomes a minimum at x = 1.', category: 'Exponential' },
  { id: 'expline', expr: 'exp(x) - 3x', a: 0, b: 3, x0: 0, x1: 3, note: 'Exponential minus a line, minimum at x = ln 3 ≈ 1.0986.', category: 'Exponential' },
  { id: 'wiggle', expr: 'x^2 + 10*sin(x)', a: -4, b: 0, x0: -4, x1: 0, note: 'Several local minima in a wide view; this bracket holds the global one near -1.306.', category: 'Mixed' },
  { id: 'recip', expr: 'x^2 + 1/x', a: 0.5, b: 3, x0: 0.5, x1: 3, note: 'Domain-sensitive (undefined at 0), minimum at x = 0.5^(1/3) ≈ 0.794.', category: 'Mixed' },
  { id: 'abs', expr: 'abs(x - 1)', a: -2, b: 3, x0: -2, x1: 3, note: "Trap: non-smooth. f' jumps from -1 to +1, so Secant sees a flat line.", category: 'Non-smooth', trap: true },
  { id: 'cbrt', expr: 'abs(x)^(1/2)', a: -1, b: 2, x0: -1, x1: 2, note: "Trap: a cusp at 0 where f' is infinite.", category: 'Non-smooth', trap: true },
];

export function findPreset(expr: string): Preset | undefined {
  const norm = (s: string) => s.replace(/\s+/g, '');
  return PRESETS.find((p) => norm(p.expr) === norm(expr));
}

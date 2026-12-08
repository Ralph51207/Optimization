export type Tier = 'Easy' | 'Medium' | 'Tricky' | 'Traps';

export interface Level {
  id: string;
  tier: Tier;
  title: string;
  expr: string;
  method: 'bisection' | 'secant';
  objective: string;
  /** Default interval (Bisection) or guesses (Secant). */
  start: [number, number];
  /** Tolerance must be at most this. */
  tolMax: number;
  /** Target x*. */
  target: number;
  /** Iteration count for the "efficient" star. */
  par: number;
  hint: string;
}

export const TIERS: Tier[] = ['Easy', 'Medium', 'Tricky', 'Traps'];

export const LEVELS: Level[] = [
  {
    id: 'l1', tier: 'Easy', title: 'First descent', expr: '(x-2)^2', method: 'bisection',
    objective: 'Find the minimizer of (x−2)² within tolerance 1e-3.',
    start: [0, 5], tolMax: 1e-3, target: 2, par: 10,
    hint: 'Bisection needs about log₂((b−a)/tol) steps. A tighter bracket means fewer steps.',
  },
  {
    id: 'l2', tier: 'Easy', title: 'Cosine valley', expr: 'cos(x)', method: 'bisection',
    objective: 'Find the minimum of cos(x) near π with tolerance 1e-4.',
    start: [2, 4], tolMax: 1e-4, target: Math.PI, par: 12,
    hint: 'π is about 3.14. Shrink the bracket around it, but keep f′ changing sign.',
  },
  {
    id: 'l3', tier: 'Medium', title: 'Hit the target efficiently', expr: 'x^2 + 1/x', method: 'bisection',
    objective: 'Hit the minimizer with tolerance 1e-5 in as few iterations as possible.',
    start: [0.5, 3], tolMax: 1e-5, target: Math.cbrt(0.5), par: 15,
    hint: 'Look at the graph first. The minimum sits a little below 0.8.',
  },
  {
    id: 'l4', tier: 'Medium', title: 'Secant sprint', expr: 'exp(x) - 3x', method: 'secant',
    objective: 'Use Secant to find the minimizer with tolerance 1e-6 in 6 iterations or fewer.',
    start: [0, 3], tolMax: 1e-6, target: Math.log(3), par: 6,
    hint: 'Secant is fast when it starts close. Where does the slope of eˣ − 3x hit 0?',
  },
  {
    id: 'l5', tier: 'Tricky', title: 'Pick your bracket', expr: 'x^3 - 6x^2 + 9x + 1', method: 'bisection',
    objective: 'The default bracket [0, 4] is invalid. Choose one that traps the local minimum (tolerance 1e-4).',
    start: [0, 4], tolMax: 1e-4, target: 3, par: 14,
    hint: 'f′(x) = 3(x−1)(x−3). You need f′(a) < 0 < f′(b).',
  },
  {
    id: 'l6', tier: 'Tricky', title: 'Wiggle room', expr: 'x^2 + 10*sin(x)', method: 'secant',
    objective: 'From (−4, 4) Secant finds the wrong valley. Pick guesses that reach the global minimum (tolerance 1e-6).',
    start: [-4, 4], tolMax: 1e-6, target: -1.3064400005, par: 6,
    hint: 'The deepest valley is on the negative side.',
  },
  {
    id: 'l7', tier: 'Traps', title: 'Break the secant', expr: 'x*atan(x)', method: 'secant',
    objective: 'This function breaks Secant from (−3, 5). Find starting guesses where it works (tolerance 1e-6).',
    start: [-3, 5], tolMax: 1e-6, target: 0, par: 8,
    hint: 'f′ flattens out far from 0, so distant secant lines shoot off. Start closer.',
  },
  {
    id: 'l8', tier: 'Traps', title: 'Sharp corner', expr: 'abs(x - 1)', method: 'bisection',
    objective: 'Secant fails on this corner (flat secant). Show that Bisection still works (tolerance 1e-4).',
    start: [-2, 3], tolMax: 1e-4, target: 1, par: 14,
    hint: 'Bisection only needs the sign of f′, which is −1 left of the corner and +1 right of it.',
  },
];

export const STAR_RULES = [
  'You get one star for reaching the target within the tolerance.',
  'You get a second star if it takes no more iterations than par.',
  'You get a third star if you predicted the number of iterations to within 2.',
];

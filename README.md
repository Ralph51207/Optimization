# OptiQuest: Interactive Optimization and Root-Finding Tool

**CCS 239 Optimization Theory and Application · Group 8**
Capayan, Quinjie Benedict E. · Chua, Ralph Martin D. · Diana, Gabriel M. · Libuna, Donjie C.

OptiQuest is a web app. You type a function of x, set an interval and a tolerance, and watch two numerical methods find a minimizer (or root) step by step. Each run shows a live graph, an iteration table, and a head-to-head comparison.

**Deployed URL:** _add after `vercel deploy`_

> **Quick start:** `npm install`, then `npm run dev`, then open <http://localhost:5173>.
> For the full step-by-step guide, see [How to run](#how-to-run).

## Methods

### 1. Bisection Method for Optimization (main)

Bisection is applied to f′. A smooth minimizer on [a, b] is where f′ changes sign from negative to positive.

- **Precondition:** to minimize, f′(a) ≤ 0 ≤ f′(b), and the two cannot both be 0. Maximize flips the signs.
- **Each iteration:** c = (a + b)/2. Then:
  - if f′(c) > 0, keep the left half (b = c), shown as LEFT;
  - if f′(c) < 0, keep the right half (a = c), shown as RIGHT;
  - if f′(c) = 0, stop (HIT).
- **Error bound:** (b − a)/2 of the bracket at the start of the iteration. This is the largest possible distance from c to the minimizer.
- **Stopping criteria** (selectable):
  - (b − a)/2 < tol (default)
  - |f′(c)| < tol
  - either one
- **Iteration count:** with the half-width rule the error after n steps is (b₀ − a₀)/2ⁿ. So the run stops after **n = ⌊log₂((b₀ − a₀)/tol)⌋ + 1** iterations, unless it hits f′(c) = 0 exactly. Example: [0, 5] with tol = 1e-4 takes 16 iterations. The tests check this formula to ±1.

### 2. Secant Method (additional)

The update rule is x_{n+1} = x_n − g(x_n)·(x_n − x_{n−1}) / (g(x_n) − g(x_{n−1})). It has two modes:

- **Optimization mode** (default, used in Versus): g = f′, so it looks for a stationary point.
- **Root mode:** g = f.

**Stopping criteria** (selectable):
- |x_{n+1} − x_n| < tol (default)
- |g(x_{n+1})| < tol
- either one

**Guards:**
- **FLAT SECANT:** g(x_n) = g(x_{n−1}).
- **INVALID INPUT:** x₀ = x₁.
- **DOMAIN ERROR:** NaN or ±∞.
- **DIVERGED:** the iterate leaves a safe window of 100× the starting width.
- **MAX ITERATIONS:** the iteration limit is reached.

In optimization mode, the point is classified with f″(x*):
- f″ > 0: local minimum
- f″ < 0: local maximum
- |f″| < 1e-7: inconclusive

A warning appears if the type of point does not match the Minimize or Maximize goal.

### Derivatives

The function is parsed **once** with math.js. f′ and f″ are computed **symbolically** with `math.derivative`. If that fails, the app falls back to central differences:

- f′(x) ≈ (f(x+h) − f(x−h)) / 2h, with h = 6·10⁻⁶·max(1, |x|)
- f″ uses a second difference with h = 10⁻⁴·max(1, |x|)

When the fallback is used, the UI shows an "f′: numerical" badge. A test checks that the numerical derivative matches the symbolic one to within 1e-6 (relative).

## Features

- **Inputs:**
  - an expression box with live KaTeX preview, friendly errors and a symbol keypad, or a polynomial-coefficient tab (degree 1–10)
  - interval, x₀ and x₁, tolerance (with quick chips), max iterations, stopping criterion, Minimize/Maximize, Secant mode, display decimals
  - 12 presets, each tagged with a category
- **Results:** status, iterations, x\*, f(x\*), f′(x\*), f″(x\*), final interval or step, classification, and evaluation counts. Every value has a copy button.
- **Iteration table:**
  - same columns as the Excel version from class
  - the current step is highlighted and synced with the graph; click a row to jump to it
  - the final row is flagged
  - CSV export and Copy-as-TSV (pastes into Excel)
  - optional scientific notation
- **Interactive graph** (custom canvas):
  - pan, wheel or pinch zoom, + / − / FIT / RESET, hover tooltip
  - draggable a/b handles that re-run the method live
  - click to set x₀ (Shift+click sets x₁)
  - lines break at asymptotes and jumps
  - Bisection view: bracket, discarded regions, midpoint and kept half
  - Secant view: two panels, f on top and f′ with the secant lines below
- **Playback:** reset, step back, play/pause, step forward, jump to end, scrubber, 0.5–4× speed.
- **Versus:**
  - scoreboard with winner badges; a method that fails, or lands on the wrong kind of point, wins nothing
  - shared graph and synchronized playback
  - log-scale convergence chart, measured against a 1e-13 reference Bisection run
  - side-by-side tables and an auto-generated verdict
- **Arena:** runs every preset, shows a summary per category, and exports CSV.
- **Extras:**
  - "What just happened?" narrator
  - Find-a-valid-bracket helper
  - predict mode
  - 8 levels with 3-star scoring and 6 badges
  - Help pages and keyboard shortcuts
  - light and dark mode; the app also respects `prefers-reduced-motion`

### Visual design

The interface is a plain, single-column tool. Pages are at most 920px wide, sections are separated by whitespace, and the copy is in sentence case.

- **Light theme by default**, with a dark theme. The footer link switches between them, and the choice is saved. All colors are CSS variables in `src/theme/styles.css`, and the graph reads the same variables, so it follows the theme too.
- **One calm blue accent** for primary buttons, links and the answer marker. Errors use a single red. Everything else is a neutral gray scale.
- **Inter** for text, with tabular numbers in tables and results. **JetBrains Mono** is used only for typed formulas.
- Bisection is drawn in the accent color with a solid line and square markers. Secant uses the text color with a dashed line and diamond markers, so the two methods can be told apart without relying on color.
- No gradients, shadows, glows, uppercase labels or decorative animation. The only motion is a short color change when a button is pressed or hovered.

## How to run

### Step 1: Install Node.js (one time only)

Download and install **Node.js 18 or newer** from <https://nodejs.org> (the "LTS" version is fine).
To check it worked, open a terminal and type:

```bash
node -v
```

You should see a version number like `v20.x.x` or higher.

### Step 2: Open a terminal in the project folder

- **Windows:** open the `Opti` folder in File Explorer, click the address bar, type `powershell`, and press Enter.
- **VS Code:** open the folder, then go to **Terminal → New Terminal**.

### Step 3: Install the project's packages (one time only)

```bash
npm install
```

This downloads everything the app needs into a `node_modules` folder. It can take a minute.

### Step 4: Start the app

```bash
npm run dev
```

Open **<http://localhost:5173>** in your browser. The app reloads by itself whenever you save a change.
To stop it, go back to the terminal and press **Ctrl + C**.

### Other commands

| Command | What it does |
|---------|--------------|
| `npm test` | Runs the engine unit tests (should say **30 passed**) |
| `npm run build` | Checks the code and builds the final website into `dist/` |
| `npm run preview` | Serves that built website at <http://localhost:4173> |

### Troubleshooting

- **`npm` is not recognized:** Node.js isn't installed, or the terminal was opened before installing it. Install Node, then open a new terminal.
- **Port 5173 is already in use:** another copy is still running. Close that terminal, or use the new address Vite prints.
- **`npm test` says "failed to find the current suite" (Windows):** the terminal path starts with a lowercase `c:\`. Run `cd C:\Users\<you>\Desktop\Opti` (capital **C**) and try again.

### Deploy (Vercel)

`vercel deploy` with the default Vite preset (build: `npm run build`, output: `dist`). There is no backend, and app state lives in `localStorage`.

## Project structure

```
src/
  engine/      pure numerical code (no React/DOM): bisection, secant, compare, types
  parser/      math.js wrapper: validation, ln/log rewriting, symbolic + numerical derivatives
  store/       Zustand store (persisted inputs, settings, stars, badges) + validated problem hook
  graph/       canvas renderer, viewport math, per-method overlays, convergence chart
  components/  inputs, results, iteration table, playback bar, UI primitives
  screens/     Home, Bisection/Secant (MethodScreen), Versus + Arena, Levels, Help
  content/     presets, levels, badges, narrator text
  theme/       styles.css (design tokens)
tests/         Vitest engine tests
```

Each run is computed in full up front and returns one result shape: iterations, summary, status, message and evaluation counts. The table, graph, narrator, Versus view and CSV export all read that same result, and playback only moves an index through it.

## Function syntax

- Variable `x`; operators `+ - * / ^`; implicit multiplication such as `2x` or `3x^2`.
- Constants `pi` and `e`.
- Functions: `sin cos tan sec csc cot asin acos atan sinh cosh tanh exp sqrt cbrt abs`.
- `ln` is the natural log. **`log` is base 10.**
- Number fields also accept constant expressions such as `pi/2`.

## Known limitations and assumptions

- Bisection assumes one minimum in the bracket. With several, it finds one of them (the app shows a note when it detects this).
- Bisection needs a valid sign change of f′. For non-smooth functions like |x−1| it still finds the corner, but f′ is undefined at the answer.
- Secant has no convergence guarantee. It can diverge, leave the domain, stall on a flat secant, or converge to a maximum or saddle point. The f″ classification and warnings point this out.
- The iteration table's (b − a)/2 column is the half-width of the bracket at the *start* of each iteration. That is the error bound for that row's midpoint c.
- When a midpoint lands exactly on f′ = 0, Bisection stops early with HIT (e.g. x⁴ − 3x³ + 2 on [0, 4] stops at 2.25 after 4 steps). That run is shorter than the log₂ formula predicts.
- Tolerances below about 1e-14 trigger a floating-point precision warning.
- Single variable only. No backend, accounts or sound.

## Screenshots

_Add screenshots of Bisection, Secant, Versus and Arena here._

# CCS 239 Optimization Theory and Application: Interactive Optimization and Root-Finding Tool

> **Working title:** OptiQuest (rename freely)
> **Course:** CCS 239 Optimization Theory and Application
> **Group 8:** Capayan, Quinjie Benedict E. · Chua, Ralph Martin D. · Diana, Gabriel M. · Libuna, Donjie C.
> **Methods implemented (only these two):**
> 1. **Bisection Method for Optimization** (main)
> 2. **Secant Method** (additional)

This file is a complete build specification. It contains **no code on purpose**. Hand it to Claude Code or Codex and have it build phase by phase (see Section 18 for the build order and a kickoff prompt).

---

## 1. Goal and Scope

Build a web application where a user types a function, sets a few parameters, and watches two numerical methods find a minimizer (or root) step by step, with a live graph, an iteration table, and a head-to-head comparison between the two methods.

**What the instructor requires (must all be satisfied, treat as P0):**

1. **Input fields**
   - Input the polynomial (as coefficients) or the function itself.
   - Left and right endpoints of the interval (where applicable).
   - Tolerance level for stopping.
   - Any other inputs the algorithm needs (for example, initial guesses for Secant).
2. **Results generation**
   - Number of iterations used.
   - Approximate root or minimizer.
   - Table of values for each iteration (intervals, function values, errors), like the MS Excel version done in class.
3. **Graphical output**
   - Plot of the function over the chosen interval, or over an interval where the root or minimizer is located.

**Bonus the instructor mentioned:** accept more than polynomials, such as sin x, cos x, e^x. We will support a full expression parser.

**What our group adds on top (P1 and P2):**

- A Desmos-style interactive graph (pan, zoom, drag handles, hover values).
- A side-by-side **comparison mode** that runs both methods on the same function.
- A step-by-step "explain what just happened" narrator.
- A light pixel-style gamified layer (levels, challenges), kept restrained.

---

## 2. Priority Tiers

| Tier | Meaning | Items |
|------|---------|-------|
| **P0** | Required by the assignment. Must work flawlessly before anything else. | Both algorithms, input fields, results summary, iteration table, function graph |
| **P1** | Core of our "interactive" pitch. | Desmos-like graph interactions, step/play/scrub controls, compare mode, input validation with friendly errors, presets, CSV export, responsive layout |
| **P2** | Polish and fun. Only after P0 and P1 are done and stable. | Levels and challenges, badges, boot screen, keyboard shortcuts, convergence-order explainer, trap-function library |

Rule for the agent: **never start a P2 item while any P0 or P1 item is broken.**

---

## 3. Tech Stack (recommended)

| Concern | Choice | Why |
|---------|--------|-----|
| App framework | **Vite + React + TypeScript** | Fast, simple, deploys to Vercel with zero config |
| Expression parsing and derivatives | **math.js** | Parses `sin(x)`, `e^x`, `2x^3`, gives symbolic `derivative()`, safe evaluation |
| Math rendering | **KaTeX** | Pretty live preview of the typed function |
| Graph | **Custom HTML canvas renderer** (preferred) | Lets us keep crisp pixel look, full control of pan/zoom, no heavy library styling to fight |
| State | React state plus one small store (Zustand or context) | Keeps method runs and UI in sync |
| Storage | `localStorage` | Save last inputs, level progress, settings |
| Tests | Vitest | Unit test the numerical engine |
| Deployment | **Vercel** (static, no backend) | Same host as the portfolio site |

Alternatives considered and rejected: Streamlit and Tkinter (hard to get a custom pixel look and smooth graph interaction), Desmos API (needs an API key and visual style cannot be matched to pixel design), Plotly (styling fights the pixel look).

If the agent has a strong reason to pick something different, it must justify it in the README, but the numerical engine must remain a pure, UI-independent module.

---

## 4. Architecture Principles

1. **Engine is separate from UI.** All numerical methods live in a pure module with no React or DOM code. Each method takes a config object and returns a **run result**: a list of iteration records plus a final summary and a status.
2. **One data shape feeds everything.** The iteration records are consumed by the table, the graph scrubber, the narrator, the compare view, and the CSV export. Do not recompute anything per view.
3. **Runs are deterministic and fully precomputed**, then the UI "plays back" the records. Step, play, pause, scrub, and reset are just moving an index. This makes compare mode and scrubbing trivial.
4. **Never crash on bad input.** Every failure becomes a typed status with a human-friendly message (see Section 10).
5. **Single source of truth for the function.** Parse once, produce f, f′ (symbolic if possible), and f″ (for verification), and share across both methods.

### Suggested folder layout (structure only)

```
/src
  /engine        pure numerical code + types + tests
  /parser        expression parsing, validation, derivative handling
  /store         app state, presets, settings
  /components    UI building blocks (panels, tables, controls)
  /graph         canvas renderer, viewport math, interaction handlers
  /screens       Home, Bisection, Secant, Versus, Levels, Help
  /theme         design tokens, pixel font setup
  /content       method explanations, preset functions, level definitions
/tests
README.md
```

---

## 5. The Numerical Methods (exact behavior)

Notation: f is the objective, f′ its derivative, tol is the tolerance, a and b are the interval endpoints.

### 5.1 Bisection Method for Optimization (main)

**Idea:** Apply bisection to the derivative. A minimizer of a smooth unimodal f on [a, b] is where f′ changes from negative to positive.

**Precondition (minimization):** f′(a) < 0 and f′(b) > 0.
**Precondition (maximization):** f′(a) > 0 and f′(b) < 0.
Support a **Minimize / Maximize** toggle. Maximize simply flips the sign tests.

**Each iteration n:**
1. Compute midpoint c = (a + b) / 2.
2. Evaluate f′(c) and f(c).
3. If minimizing:
   - If f′(c) > 0, the minimizer is in the left half, so set b = c. Record decision "LEFT".
   - If f′(c) < 0, the minimizer is in the right half, so set a = c. Record decision "RIGHT".
   - If f′(c) = 0 exactly, stop, c is a stationary point. Record decision "HIT".
4. Compute the current error bound (b − a) / 2.
5. Stop when the stopping criterion is met (user selectable, see below) or max iterations is reached.

**Stopping criteria (user selectable, default is the first):**
- Interval half-width (b − a) / 2 < tol
- |f′(c)| < tol
- Either of the two (whichever happens first)

**Final answer:** x* = last midpoint c. Also report f(x*), f′(x*), final interval, and final error bound.

**Sanity formula to display in Help and use in tests:** the expected number of iterations for the half-width criterion is about ceil(log2((b − a) / tol)) − 1 or that value, depending on exact stop rule. Use whatever matches the implemented rule and state it in the README.

**Derivative source:** use math.js symbolic derivative when possible. If symbolic derivation fails (unsupported function), fall back to a central-difference numerical derivative with a small step (documented in README) and show a visible badge "f′: numerical" so the user knows.

### 5.2 Secant Method (additional)

The secant method supports **two modes**, selectable by a toggle. This is important so the comparison with Bisection is fair.

**Mode A: Optimization mode (default, used in Versus).**
Find a stationary point by applying the secant root-finder to f′.

Update rule: x_{n+1} = x_n − f′(x_n) · (x_n − x_{n−1}) / (f′(x_n) − f′(x_{n−1})).

**Mode B: Root-finding mode.**
Same update rule but applied directly to f (find x where f(x) = 0).

**Inputs:** two initial guesses x₀ and x₁ (default to the interval endpoints a and b when coming from Versus), tolerance, max iterations.

**Each iteration records:** x_{n−1}, x_n, g(x_{n−1}), g(x_n) (where g is f′ or f depending on mode), x_{n+1}, f(x_{n+1}), and the step error |x_{n+1} − x_n|.

**Stopping criteria (selectable):**
- |x_{n+1} − x_n| < tol (default)
- |g(x_{n+1})| < tol
- Either

**Guards:**
- If g(x_n) − g(x_{n−1}) is zero or extremely close to zero, stop with status "FLAT SECANT" and explain that the secant line is horizontal so it never crosses the axis.
- If x₀ = x₁, reject before running.
- If a value becomes NaN or Infinity, stop with status "DIVERGED / OUT OF DOMAIN".
- If the iterate leaves a user-defined "safe window" (default: 100 times the initial interval width), stop with status "DIVERGED".
- Max iterations reached gives status "MAX ITERATIONS".

**After convergence in optimization mode, classify the point** using the sign of f″(x*):
- f″ > 0: **local minimum**
- f″ < 0: **local maximum**
- f″ ≈ 0: **inconclusive / possible saddle**
Show this classification as a badge. If the user asked to Minimize but the secant landed on a maximum, show a clear warning ("Secant found a stationary point, but it is a maximum, not a minimum").

### 5.3 Shared run result shape (conceptual, not code)

Every run returns:
- `method` identifier and `mode`
- `config` snapshot (function text, a, b, x0, x1, tol, max iterations, criterion, min or max)
- `iterations[]`, each with the fields listed above for that method plus an index
- `summary`: iteration count, approximate x*, f(x*), f′(x*), final error, classification
- `status`: CONVERGED, MAX_ITERATIONS, INVALID_BRACKET, FLAT_SECANT, DIVERGED, DOMAIN_ERROR, INVALID_INPUT
- `evaluation counts`: number of f evaluations and number of f′ evaluations (used in compare mode)
- `message`: one friendly sentence explaining the status

---

## 6. Input Specification

### 6.1 Function input (two ways, user can switch)

**Tab 1: Expression box (default)**
- Single text field. Accepts: `x`, `+ - * / ^`, parentheses, implicit multiplication (`2x`, `3x^2`), constants `pi` and `e`, functions `sin cos tan asin acos atan sinh cosh tanh exp ln log sqrt abs`.
- Live **KaTeX preview** below the field, rendering the parsed function.
- Live validation: green tick state if parseable, friendly red message if not (for example "I did not understand `2xx`. Did you mean `2*x*x` or `2x^2`?").
- A small **keypad row** of buttons (x, ^, sin, cos, exp, ln, sqrt, pi, e) that insert at the cursor, so mobile users do not need to type symbols.

**Tab 2: Polynomial coefficients**
- Degree selector (1 to 10).
- Labeled fields for aₙ, aₙ₋₁, ..., a₁, a₀, shown as the form f(x) = aₙxⁿ + ... + a₁x + a₀.
- Live KaTeX preview.
- Converting between tabs keeps the function in sync when possible (polynomial to expression is always possible).

### 6.2 Parameters

| Field | Applies to | Default | Notes |
|-------|-----------|---------|-------|
| Left endpoint a | Bisection, view window | -5 | Number, validated |
| Right endpoint b | Bisection, view window | 5 | Must be greater than a |
| Initial guess x₀ | Secant | a | Must differ from x₁ |
| Initial guess x₁ | Secant | b | |
| Tolerance | Both | 1e-4 | Quick chips (1e-2, 1e-4, 1e-6, 1e-8) plus custom field |
| Max iterations | Both | 50 | Range 1 to 500 |
| Stopping criterion | Both | See methods | Dropdown |
| Goal | Bisection, Secant optimization | Minimize | Minimize or Maximize toggle |
| Secant mode | Secant | Optimization | Optimization (on f′) or Root-finding (on f) |
| Display decimals | Table and results | 6 | 2 to 12 |

### 6.3 Presets

A dropdown "Load example" with at least these (each includes recommended a, b, and a one-line note):

1. `(x-2)^2` on [0, 5], simplest parabola, minimum at x = 2
2. `x^2 + 4x + 7` on [-5, 2]
3. `x^4 - 3x^3 + 2` on [0, 4], quartic with a non-obvious minimum
4. `x^3 - 6x^2 + 9x + 1` on [0, 4], cubic with a local min and a local max (shows why the interval matters)
5. `cos(x)` on [2, 4], minimum at pi
6. `x*exp(-x)` rewritten as `-x*exp(-x)` on [0, 4], exponential-type
7. `x^2 + 10*sin(x)` on [-4, 0], several local minima in a wide view
8. `abs(x - 1)` on [-2, 3], non-smooth, shows where derivative-based methods struggle (mark as "Trap")
9. `x^2 + 1/x` on [0.5, 3], domain-sensitive

Presets must load function, interval, and sensible initial guesses together.

---

## 7. Results Display (P0)

A **Results card** that updates after each run:

- **Status banner** (CONVERGED, MAX ITERATIONS, etc.) with a one-sentence plain-language message.
- **Iterations used**
- **Approximate minimizer (or root) x\***
- **f(x\*)**
- **f′(x\*)** (how close to a true stationary point)
- **Final interval** and **final error bound** (Bisection) or **last step size** (Secant)
- **Classification badge** (local min, local max, inconclusive) from f″
- **Evaluation counts** (f and f′)

Present numbers using the "Display decimals" setting, with a copy-to-clipboard button on each value.

---

## 8. Iteration Table (P0)

Must mirror the MS Excel layout used in class, with more helper features.

### Bisection table columns
`n` | `a` | `b` | `c = (a+b)/2` | `f′(c)` | `f(c)` | `(b − a)/2` (error bound) | `Decision` (LEFT, RIGHT, HIT)

### Secant table columns
`n` | `xₙ₋₁` | `xₙ` | `g(xₙ₋₁)` | `g(xₙ)` | `xₙ₊₁` | `f(xₙ₊₁)` | `|xₙ₊₁ − xₙ|` (error)

(Header label for g should read f′ in optimization mode and f in root-finding mode.)

### Table behavior
- Sticky header, scrollable body, monospace pixel-friendly numerals, right-aligned numbers.
- **Current-step row highlight** synchronized with the graph scrubber. Clicking a row jumps the graph to that step.
- The final row is marked (for example with a flag glyph).
- **Export CSV** button (and **Copy as TSV** so it pastes straight into Excel).
- Option to show values in scientific notation for very small numbers.
- Empty state before any run: friendly placeholder ("Press START to see iterations here").

---

## 9. Graph Specification (the Desmos-like part)

Custom canvas renderer with pixel-crisp rendering (no anti-blur scaling; draw lines with a deliberate chunky look, integer pixel alignment for grid and axes).

### 9.1 Viewport and navigation (P1)
- **Pan** by dragging the background.
- **Zoom** with mouse wheel (zoom around cursor) and pinch on touch. Buttons: `+`, `−`, `FIT` (fit to interval and curve), `RESET`.
- Axes with tick labels that adapt to zoom level, light grid with major/minor lines.
- **Auto-fit** on load: view covers [a, b] with margin and a y-range that fits the function over that span (clamp huge values so asymptotes do not wreck the view).
- Handle discontinuities and asymptotes: break the line where the function is undefined or jumps wildly instead of drawing a vertical slash.

### 9.2 What is drawn
- f(x) curve (main line).
- Optional toggles: **f′(x)** curve (thin or dashed), **f″(x)** off by default.
- **Interval shading** for [a, b] (Bisection) and draggable **handles** at a and b on the x-axis.
- For Bisection, at the current step: the shrinking bracket, the midpoint marker c, and a small arrow or label showing which half is kept. Previously discarded regions fade to a dim tint.
- For Secant, at the current step: the two points (xₙ₋₁, g(xₙ₋₁)) and (xₙ, g(xₙ)) on the **g curve** (f′ in optimization mode), the **secant line** through them extended to the x-axis, and the new iterate xₙ₊₁ where it crosses.
  - In optimization mode, show a **dual-panel graph**: top panel = f(x) with the iterates marked; bottom panel = f′(x) with secant lines (because the secant lines live on f′, not f). Panels share the x-axis and pan/zoom together.
- Final answer marker x\* with a labeled flag.
- Iteration trail: small numbered markers for visited points (numbers shown only when zoomed in enough to be readable).

### 9.3 Interactions (P1)
- **Hover** anywhere: crosshair with a tooltip of (x, f(x)) and, if f′ is shown, f′(x).
- **Drag the a and b handles** to change the interval; inputs update live and the run re-computes (debounced).
- **Click on the graph** to set x₀ (shift-click for x₁) in Secant.
- Click a table row or iteration marker to jump to that step.
- Touch gestures equivalent to the above.

### 9.4 Playback bar (under the graph)
`⏮ Reset` · `◀ Step back` · `▶ Play / ⏸ Pause` · `Step forward ▶` · `⏭ Jump to end`
- **Scrubber slider** across iterations.
- **Speed control** (0.5x, 1x, 2x, 4x).
- Current iteration indicator ("Step 4 / 13").

---

## 10. Validation and Friendly Errors

Every error is a plain sentence with a suggested fix, and never a stack trace.

| Situation | Behavior |
|-----------|----------|
| Unparseable expression | Inline message with suggestion |
| a ≥ b | "Left endpoint must be smaller than right endpoint." Offer a swap button |
| Bisection precondition fails (f′(a) and f′(b) do not have opposite required signs) | Explain it in one or two sentences, show the f′ values at both ends, and offer **"Find a valid bracket"** (scans the visible range for a sign change of f′ and proposes an interval) |
| Function undefined at endpoint (for example ln of a negative) | Name the offending x and suggest shrinking the interval |
| Tolerance less than or equal to 0 or not a number | Inline error |
| Tolerance extremely small (below machine-practical, say 1e-14) | Warning that the result may be limited by floating-point precision |
| Secant x₀ = x₁ | Block run with message |
| Secant flat step | Status FLAT SECANT with explanation and "try different starting points" hint |
| Secant divergence | Status DIVERGED with explanation, show where it escaped |
| Max iterations hit | Status MAX ITERATIONS, suggest raising the limit or loosening the tolerance |
| Multiple local minima inside the bracket | Non-blocking note: "This interval may contain more than one minimum; Bisection will find one of them." |

The app must remain usable (no white screen) for any input, including empty fields.

---

## 11. Compare Mode ("VERSUS") (P1)

A dedicated screen that runs **both methods on the same function and tolerance** and presents the result as a head-to-head.

### 11.1 Setup
- One shared function input and one shared tolerance, max iterations, and Minimize/Maximize toggle.
- Bisection uses [a, b]. Secant uses x₀ and x₁, **defaulting to a and b** so both start from the same information. The user can override.
- Secant runs in **optimization mode** here so both methods target the same thing (a stationary point of f).
- A single **START** button runs both.

### 11.2 Output
- **Scoreboard** (two columns, one per method):
  - Iterations
  - Approximate x\*
  - f(x\*)
  - |f′(x\*)|
  - Total f′ evaluations (and f evaluations)
  - Final status
  - Classification (min / max / inconclusive)
- **Winner badges** for: fewest iterations, fewest evaluations, smallest |f′(x\*)|. Ties are shown as ties. If one method failed, say so and do not award it a win.
- **Shared graph** showing the function with both methods' iterates in different visual styles (see color rules in Section 13: Bisection = accent color solid, Secant = foreground color dashed, plus different marker shapes so it works without relying on color).
- **Synchronized playback**: one scrubber drives both methods; if one finishes earlier it holds its final state.
- **Convergence chart** below: x-axis is iteration number, y-axis is error on a **log scale**, one line per method. Error is measured against a **reference answer** computed internally with a very tight-tolerance Bisection run. This visually shows linear convergence (Bisection, steady halving) versus superlinear (Secant, curve drops faster).
- **Side-by-side tables** (tabs or split view) for both methods' iteration tables.
- **Plain-language verdict** auto-generated, for example: "Secant reached the tolerance in 5 iterations versus 14 for Bisection, but Bisection was guaranteed to converge because the bracket was valid." Keep it factual and generated from the actual results, never hardcoded.

### 11.3 Arena (batch comparison)
A sub-view that runs both methods across **all presets** with the current tolerance and shows one results table:

`Function` | `Interval` | `Bisection iters` | `Secant iters` | `Winner` | `Notes` (for example "Secant diverged", "Both converged to different local minima")

- Export Arena table to CSV.
- This directly satisfies "comparing both methods with the same function types."

### 11.4 Function-type comparison
A filter or grouping in the Arena by function category: **Polynomial, Trigonometric, Exponential, Mixed, Non-smooth (traps)**. Each preset is tagged with a category. Show a short summary row per category (average iterations per method, number of failures).

---

## 12. Screens and Navigation

Top navigation bar (always visible, large click targets, keyboard accessible):

`HOME` · `BISECTION` · `SECANT` · `VERSUS` · `LEVELS` · `HELP`

### 12.1 HOME
- Title, one line of description, and big buttons to each mode.
- "Quick start" row: load a preset and jump straight into Bisection.
- Short skippable boot-in animation allowed (see Section 14), shown at most once per session.

### 12.2 BISECTION and SECANT screens (same layout)
Desktop layout, three zones:
- **Left column: Inputs** (function tabs, parameters, presets, START).
- **Center: Graph** with playback bar underneath.
- **Right column or lower area: Results card, then Iteration table.**
- A collapsible **"What just happened?" narrator box** under the graph (Section 12.5).

Mobile layout: single column in this order: Inputs (collapsible), Graph with playback bar, Results, Table. Navigation collapses to a bottom tab bar.

### 12.3 VERSUS
As described in Section 11.

### 12.4 LEVELS (P2)
See Section 15.

### 12.5 Narrator ("What just happened?")
For each iteration, generate one or two plain sentences from the actual numbers.
- Bisection example: "Midpoint c = 2.5. The slope there is positive, so the curve is still rising. The minimum must be to the left. Keep [0, 2.5], discard the right half."
- Secant example: "Draw a line through the last two slope values. It hits zero at x = 2.31, so that is our next guess."
A toggle lets the user switch narration off.

### 12.6 HELP
- One page per method: the idea in two sentences, the formula, when it works, when it fails, the stopping criteria used, and a tiny worked example.
- Glossary: tolerance, bracket, unimodal, stationary point, convergence order.
- Keyboard shortcut list.
- Short "How to read the table" guide.

---

## 13. Visual Design: Pixel / Gamified, Restrained

### 13.1 Reference
Inspired by the portfolio at **https://gaburino.vercel.app/** ("The Gab Cave"). The page itself reads as an after-hours room with a single computer, a boot-up moment ("Turning on the monitor..." then ENTER), and numbered sections (Computer, Bulletin board, Certificates, Project TV). That "one room, one computer" feel is the mood to echo: calm, nocturnal, focused.

**Instruction to the agent:** inspect the live site's CSS (colors, fonts, spacing, border styles) and extract its design tokens. Use the site's **actual** palette and typography as the source of truth. The suggested colors below are only a fallback if the site cannot be inspected.

### 13.2 Hard rules (the anti-eyesore contract)
1. **Exactly 3 colors** plus opacity variants of those three:
   - **Ink**: dark background
   - **Paper**: light foreground for text, lines, and borders
   - **Accent**: one highlight color for interactive elements, the active method, and key results
   - Fallback suggestion if the site tokens cannot be read: Ink `#14161f`, Paper `#e8e4d4`, Accent `#f2b84b` (swap to match the portfolio).
2. **Method identity without extra colors:**
   - Bisection = Accent, solid line, square markers
   - Secant = Paper, dashed line, diamond markers
   - Status states (success, warning, error) are shown with **icons and text labels**, not new colors. Use accent-filled vs outlined vs crossed treatments.
3. **Effects budget (maximum):**
   - Pressed-button effect (shift 2px down, flip the pixel shadow).
   - Current-step highlight in the table and graph.
   - One optional, skippable boot-in splash per session (under 2 seconds).
   - Optional tiny blinking cursor in the function input.
   - **Banned:** scanlines, CRT curvature, screen shake, glow, bloom, parallax, particle effects, constant looping animation, auto-playing sound, gradients, drop shadows with blur.
4. **Reduced motion and effects-off:** respect `prefers-reduced-motion`, and include a visible **"Effects: ON/OFF"** toggle in the footer or settings that disables all animation including the splash.
5. **Readability beats theme.** Data-heavy areas (tables, results numbers, input fields) use a clear pixel-style or monospace font at a comfortable size. The very pixelated display font is used **only** for titles, nav labels, and button captions, never for paragraphs or table data.

### 13.3 Typography
- Display (titles, nav, buttons): a pixel font such as Press Start 2P or Silkscreen, used sparingly and large enough to read.
- Body, tables, inputs: a readable pixel-friendly or monospace face such as VT323, Pixelify Sans, or the same font family the portfolio uses for body text.
- Minimum body size 14px equivalent, tables 14 to 16px, and generous line height.
- Always provide a normal system monospace fallback.

### 13.4 Component style
- 2px solid borders in Paper, square corners (no radius), chunky "pixel notch" corners optional but subtle.
- Panels look like windows in a retro OS: a thin title bar with a label such as `INPUT.EXE`, `GRAPH.EXE`, `RESULTS.EXE`. Keep this to labels only; no fake window dragging unless time allows.
- Buttons: rectangular, hard offset shadow (a solid block, no blur), pressed state removes the shadow.
- Inputs: dark fill, Paper border, Accent border on focus, visible focus ring (never remove focus outlines).
- Icons: simple pixel-art glyphs, 16x16 or 24x24 scale, drawn crisp (no smoothing).
- Plot rendering: crisp 1px or 2px lines, no anti-aliasing blur on grid and axes, function curve drawn slightly thicker.
- Spacing on an 8px grid.

### 13.5 Accessibility
- Text/background contrast at least 4.5:1 for body and 3:1 for large text and UI borders. Verify Paper on Ink and Accent on Ink.
- Never convey meaning by color alone (that is why methods also differ by dash style and marker shape).
- Full keyboard operation, logical tab order, ARIA labels on icon-only buttons, aria-live region for run status messages.
- Graph has a text alternative: a summary line ("Graph of f(x) on [0, 5], minimum near x = 2") and the table as the accessible data equivalent.

---

## 14. Boot Splash (P2, optional)

A very short intro that nods to the portfolio's "turning on the monitor" moment:
- Shows the title and a line such as "Booting optimizer..." with a simple pixel loading bar, about 1 to 1.5 seconds.
- **Skippable** with any key or click.
- Shown only once per session. Fully disabled when Effects are OFF or reduced motion is set.

---

## 15. Gamified Layer (P2, keep it light)

Goal: motivation and learning, not distraction. It must never block access to the free-play modes.

### 15.1 Levels
A LEVELS screen with a short list of preset problems grouped into tiers (Easy, Medium, Tricky, Traps). Each level provides a function, an interval, and a goal.

Level objectives (examples):
- "Find the minimizer of (x-2)^2 within tolerance 1e-3."
- "Hit the target with the fewest iterations by choosing your tolerance and interval wisely."
- "This function breaks Secant. Find starting guesses where it works."
- "Predict the iteration count before running (within ±2) for a bonus."

### 15.2 Scoring and progress
- Each level awards up to **3 stars** based on simple, transparent rules (for example: solved = 1, solved efficiently = 2, solved plus correct prediction = 3). Rules are visible on the level card.
- Progress is stored in `localStorage` with a **Reset progress** button.
- A small HUD shows total stars. No XP bars, no timers, no leaderboards.

### 15.3 Badges (maximum 6)
Examples: "First Run", "Bracketed" (fixed an invalid bracket using the helper), "Showdown" (completed a Versus run), "Trap Spotter" (triggered and understood a failure), "Predictor", "Arena Complete".

### 15.4 Predict mode
Before running, the user clicks a spot on the graph where they think the minimizer is. After the run, show their guess versus the answer and the distance. Purely educational, small, optional.

---

## 16. Keyboard Shortcuts (P2)

| Key | Action |
|-----|--------|
| `Space` | Play / Pause |
| `→` / `←` | Step forward / back |
| `Home` / `End` | Jump to start / end |
| `R` | Reset |
| `Enter` (in inputs) | Run |
| `F` | Fit graph to view |
| `?` | Open Help / shortcut list |

Shortcuts are disabled while typing in an input field.

---

## 17. Testing and Acceptance Criteria

### 17.1 Engine unit tests (Vitest), required
Known cases the engine must pass (tolerance 1e-6 unless stated):

| Function | Interval or guesses | Expected |
|----------|---------------------|----------|
| (x-2)^2 | [0, 5] | Bisection minimizer ≈ 2 |
| (x-2)^2 | x₀=0, x₁=5 (Secant, optimization mode) | Converges to 2 in **very few steps**, because f′ is linear so the secant is exact after one update |
| x^2 + 4x + 7 | [-5, 2] | Minimizer ≈ -2 |
| x^4 - 3x^3 + 2 | [0, 4] | Minimizer ≈ 2.25 |
| cos(x) | [2, 4] | Minimizer ≈ π (3.14159...) |
| x^3 - 6x^2 + 9x + 1 | [2, 4] | Local minimizer at 3; classification = local minimum |
| x^3 - 6x^2 + 9x + 1 | [0, 2] with Minimize | Invalid bracket status (the stationary point at 1 is a maximum) |
| Maximize (x-2)^2 negated, or `-(x-2)^2` | [0, 5], Maximize | Maximizer ≈ 2 |

Additional engine tests:
- Invalid bracket returns `INVALID_BRACKET` and never loops.
- Secant with identical function values returns `FLAT_SECANT`.
- NaN or Infinity returns a typed failure, not an exception.
- Bisection iteration count matches the documented log2 formula (±1).
- Numerical derivative fallback agrees with symbolic derivative on a test function within a stated tolerance.
- The reference minimizer used by the Versus error chart is accurate to at least 1e-10.

### 17.2 UI acceptance checklist

- [ ] User can enter an expression **or** polynomial coefficients.
- [ ] Left/right endpoints, tolerance, and extra inputs (x₀, x₁, max iterations) are available.
- [ ] Results show iteration count, approximate minimizer, f(x\*), and status.
- [ ] Full iteration table shown for both methods, columns as specified, with current-step highlighting.
- [ ] Graph shows the function over the interval, with pan, zoom, hover, and fit.
- [ ] Bisection step visualization shows bracket, midpoint, and kept half.
- [ ] Secant step visualization shows the secant line and new iterate.
- [ ] Play, pause, step, back, scrub, and speed controls all work.
- [ ] Versus mode runs both methods on one function and shows scoreboard, shared graph, and log-scale convergence chart.
- [ ] Arena runs all presets and exports CSV.
- [ ] Invalid inputs produce friendly messages, never a blank screen or console-only error.
- [ ] CSV export and copy-as-TSV work and open correctly in Excel.
- [ ] Works on a phone-width screen (360px) and desktop (1440px).
- [ ] Only 3 base colors used; effects toggle disables all animation.
- [ ] Lighthouse accessibility score of at least 90.
- [ ] Deployed to Vercel and loads without errors.

---

## 18. Build Order for the Agent

Build in this order and **stop to verify after each phase**.

**Phase 1: Engine (P0)**
Parser wrapper, derivative handling, Bisection (optimization), Secant (both modes), shared run-result shape, unit tests from Section 17.1. No UI yet.

**Phase 2: Plain working UI (P0)**
Single Bisection screen: inputs, START, results card, iteration table, static graph of f over [a, b]. Add the Secant screen with the same layout. Unstyled is fine. This phase alone should meet the assignment.

**Phase 3: Interactive graph (P1)**
Custom canvas renderer: pan, zoom, fit, hover, handles, bracket and secant-line overlays, dual panel for Secant optimization mode, playback bar, scrubber, table sync.

**Phase 4: Validation and presets (P1)**
Friendly errors, "Find a valid bracket" helper, presets with categories, keypad, KaTeX preview, polynomial coefficient tab.

**Phase 5: Versus and Arena (P1)**
Scoreboard, shared graph, synchronized playback, log-scale convergence chart, verdict text, Arena table, category summary, CSV export.

**Phase 6: Pixel theme (P1)**
Apply design tokens from the portfolio site, fonts, component styling, window-title labels, responsive layout, accessibility pass, effects toggle.

**Phase 7: Polish and gamified layer (P2)**
Narrator, Help pages, shortcuts, boot splash, levels, badges, predict mode.

**Phase 8: Ship**
README (setup, how each method works, how to run tests, known limitations), Vercel deployment, final checklist run.

### Kickoff prompt to paste into Claude Code or Codex

> Read `CCS239_Optimization_App_Spec.md` fully. Build the project in the phases listed in Section 18, in order. After each phase, run the tests, summarize what works, list anything unfinished, and wait for my confirmation before starting the next phase. Do not start any P2 item until all P0 and P1 items pass. Keep the numerical engine free of UI code. Before styling, inspect https://gaburino.vercel.app/ and extract its colors and fonts into the design tokens. If anything in the spec is ambiguous, state your assumption in the README and continue.

---

## 19. README Requirements (deliverable)

The repository README must include: project title and group members, the two implemented methods with a short explanation and formulas, setup and run instructions, test instructions, the stopping criteria used and how the iteration-count formula relates, how the numerical derivative fallback works, known limitations (for example, Bisection assumes a single minimum in the bracket; Secant has no convergence guarantee), screenshots, and the deployed URL.

---

## 20. Explicit Non-Goals

- No user accounts, backend, or database.
- No additional numerical methods beyond the two chosen ones.
- No multi-variable functions (single variable x only).
- No sound effects.
- No heavy 3D or particle visuals.

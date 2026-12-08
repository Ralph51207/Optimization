import { useEffect, useMemo } from 'react';
import katex from 'katex';
import { Panel } from '../components/ui';

function M({ t, block = false }: { t: string; block?: boolean }) {
  const html = useMemo(() => katex.renderToString(t, { throwOnError: false, displayMode: block }), [t, block]);
  return <span className={block ? 'math-block' : ''} dangerouslySetInnerHTML={{ __html: html }} />;
}

const SHORTCUTS: [string, string][] = [
  ['Space', 'Play / Pause'],
  ['→ / ←', 'Step forward / back'],
  ['Home / End', 'Jump to start / end'],
  ['R', 'Reset playback'],
  ['Enter (in a field)', 'Run'],
  ['F', 'Fit graph to view'],
  ['?', 'Open this help'],
];

const GLOSSARY: [string, string][] = [
  ['Tolerance', 'How close is close enough. The method stops when its error measure drops below this number.'],
  ['Bracket', 'An interval [a, b] known to contain the answer. For minimization: f′(a) < 0 and f′(b) > 0.'],
  ['Unimodal', 'A function with exactly one minimum (or maximum) in the interval: it only goes down, then up.'],
  ['Stationary point', 'A point where f′(x) = 0: a local minimum, local maximum, or saddle/inflection point.'],
  ['Convergence order', 'How fast the error shrinks. Bisection is linear (error halves every step). Secant is superlinear with order ≈ 1.618 (the golden ratio), so the number of correct digits grows by about 60% each step once it is close.'],
];

export default function HelpScreen({ sub }: { sub: string }) {
  useEffect(() => {
    if (sub) document.getElementById(`help-${sub}`)?.scrollIntoView({ block: 'start' });
  }, [sub]);
  return (
    <div className="screen help">
      <header className="screen-head">
        <div>
          <p className="eyebrow">Reference</p>
          <h1>Help</h1>
          <p className="muted">How each method works, when it fails, and how to read the output.</p>
        </div>
      </header>

      <nav className="help-toc" aria-label="Help sections">
        <a href="#/help/bisection">Bisection</a>
        <a href="#/help/secant">Secant</a>
        <a href="#/help/table">Reading the table</a>
        <a href="#/help/glossary">Glossary</a>
        <a href="#/help/syntax">Function syntax</a>
        <a href="#/help/shortcuts">Shortcuts</a>
      </nav>

      <div className="help-grid">
        <div id="help-bisection">
          <Panel title="Bisection Method for Optimization" id="h-bis">
            <p>
              <b>Idea.</b> A smooth minimum is where the slope f′ changes from negative to positive. Bisection keeps halving a bracket around that sign change
              until it is narrower than the tolerance.
            </p>
            <h3>Formula</h3>
            <M block t={String.raw`c_n = \frac{a_n + b_n}{2},\qquad \begin{cases} f'(c_n) > 0 \Rightarrow b_{n+1} = c_n & \text{(keep left)}\\ f'(c_n) < 0 \Rightarrow a_{n+1} = c_n & \text{(keep right)}\end{cases}`} />
            <p>Maximize flips the sign tests.</p>
            <h3>Stopping criteria</h3>
            <ul>
              <li>
                Half-width (default): stop when <M t={String.raw`(b_n - a_n)/2 < \text{tol}`} />, the largest possible distance from c to the true minimizer.
              </li>
              <li>
                Slope: stop when <M t={String.raw`|f'(c_n)| < \text{tol}`} />.
              </li>
              <li>Either: whichever happens first.</li>
            </ul>
            <p>
              With the half-width rule the number of iterations is <M t={String.raw`n = \left\lfloor \log_2 \frac{b-a}{\text{tol}} \right\rfloor + 1`} />. For [0, 5] and tol = 1e-4 that is 16.
            </p>
            <h3>When it works / fails</h3>
            <ul>
              <li>Always converges when the bracket is valid (f′(a) &lt; 0 &lt; f′(b) for a minimum). It only needs the sign of f′.</li>
              <li>Fails before starting when the bracket is invalid. Use <b>Find a valid bracket</b>.</li>
              <li>With several minima inside the bracket it finds one of them, not necessarily the lowest.</li>
              <li>Slow: it gains about one binary digit per step.</li>
            </ul>
            <h3>Tiny example</h3>
            <p>
              f(x) = (x−2)², f′(x) = 2(x−2), [0, 5]. c₁ = 2.5, f′ = 1 &gt; 0, keep [0, 2.5]. c₂ = 1.25, f′ = −1.5 &lt; 0, keep [1.25, 2.5]. c₃ = 1.875 … → 2.
            </p>
          </Panel>
        </div>

        <div id="help-secant">
          <Panel title="Secant Method" id="h-sec">
            <p>
              <b>Idea.</b> Replace the curve by the straight line through the last two points and jump to where that line crosses zero. In optimization mode it
              is applied to f′, so it looks for f′(x) = 0. In root mode it is applied to f.
            </p>
            <h3>Formula (g = f′ or f)</h3>
            <M block t={String.raw`x_{n+1} = x_n - g(x_n)\,\frac{x_n - x_{n-1}}{g(x_n) - g(x_{n-1})}`} />
            <h3>Stopping criteria</h3>
            <ul>
              <li>
                Step (default): <M t={String.raw`|x_{n+1} - x_n| < \text{tol}`} />
              </li>
              <li>
                Residual: <M t={String.raw`|g(x_{n+1})| < \text{tol}`} />
              </li>
              <li>Either: whichever happens first.</li>
            </ul>
            <h3>When it works / fails</h3>
            <ul>
              <li>Very fast near the answer (order ≈ 1.618) and needs no bracket.</li>
              <li>
                <b>No convergence guarantee.</b> It can diverge, leave the function's domain, or stop on a <b>flat secant</b> when g(xₙ) = g(xₙ₋₁).
              </li>
              <li>It finds <i>any</i> stationary point: check the f″ classification badge (min / max / inconclusive).</li>
              <li>The run stops as DIVERGED if an iterate leaves a safe window 100× the starting width.</li>
            </ul>
            <h3>Tiny example</h3>
            <p>
              f(x) = (x−2)², g = f′ = 2x − 4 is a straight line, so from x₀ = 0, x₁ = 5 the first secant line <i>is</i> g, and x₂ = 2 exactly.
            </p>
          </Panel>
        </div>

        <div id="help-table">
          <Panel title="How to read the table" id="h-table">
            <ul>
              <li>Each row is one iteration. The highlighted row matches the step shown on the graph; click any row to jump there.</li>
              <li>
                <b>Bisection:</b> a, b are the bracket at the start of the step, c is its midpoint, (b − a)/2 is the error bound, and Decision says which half is
                kept (LEFT, RIGHT, or HIT for an exact stationary point).
              </li>
              <li>
                <b>Secant:</b> xₙ₋₁ and xₙ are the two points the line goes through, xₙ₊₁ is where it crosses zero, and |xₙ₊₁ − xₙ| is the step size used as the error.
              </li>
              <li>The final row has a flag. Use CSV or Copy TSV to paste straight into Excel.</li>
              <li>Turn on scientific notation (Display options) to read very small errors.</li>
            </ul>
          </Panel>
        </div>

        <div id="help-glossary">
          <Panel title="Glossary" id="h-gloss">
            <dl className="glossary">
              {GLOSSARY.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </Panel>
        </div>

        <div id="help-syntax">
          <Panel title="Function syntax" id="h-syntax">
            <ul>
              <li>Variable <code>x</code>; operators <code>+ - * / ^</code>; implicit multiplication like <code>2x</code> or <code>3x^2</code>.</li>
              <li>Constants <code>pi</code>, <code>e</code>.</li>
              <li>
                Functions <code>sin cos tan asin acos atan sinh cosh tanh exp sqrt abs</code>, <code>ln</code> (natural log) and <code>log</code> (base 10).
              </li>
              <li>Number fields also accept constants like <code>pi/2</code> or <code>sqrt(2)</code>.</li>
              <li>
                f′ is computed symbolically. If that is impossible, a central difference f′(x) ≈ (f(x+h) − f(x−h)) / 2h with h = 6·10⁻⁶·max(1, |x|) is used and a
                <b> f′: numerical</b> badge is shown.
              </li>
            </ul>
          </Panel>
        </div>

        <div id="help-shortcuts">
          <Panel title="Keyboard shortcuts" id="h-keys">
            <table className="iter-table keys">
              <tbody>
                {SHORTCUTS.map(([k, v]) => (
                  <tr key={k}>
                    <td>
                      <kbd>{k}</kbd>
                    </td>
                    <td>{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="muted small">Shortcuts are off while you are typing in a field.</p>
          </Panel>
        </div>
      </div>
    </div>
  );
}

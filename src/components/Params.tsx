import { useStore } from '../store/store';
import { useProblem } from '../store/useProblem';
import { Field, Segmented, Select, Toggle } from './ui';

const TOL_CHIPS = ['1e-2', '1e-4', '1e-6', '1e-8'];
const DECIMALS = Array.from({ length: 11 }, (_, i) => ({ value: String(i + 2), label: String(i + 2) }));

export default function Params({ method }: { method: 'bisection' | 'secant' | 'versus' }) {
  const inputs = useStore((s) => s.inputs);
  const setInput = useStore((s) => s.setInput);
  const setInputs = useStore((s) => s.setInputs);
  const settings = useStore((s) => s.settings);
  const setSetting = useStore((s) => s.setSetting);
  const p = useProblem();
  const showGuesses = method === 'secant' || (method === 'versus' && inputs.versusCustomGuesses);
  const usesGoal = method !== 'secant' || inputs.secMode === 'optimize';

  return (
    <div className="params">
      {method === 'secant' && (
        <div className="field">
          <span className="label">What to find</span>
          <Segmented
            label="What to find"
            value={inputs.secMode}
            onChange={(v) => setInput('secMode', v)}
            options={[
              { value: 'optimize', label: 'Minimum or maximum' },
              { value: 'root', label: 'Root' },
            ]}
          />
        </div>
      )}

      {usesGoal && (
        <div className="field">
          <span className="label">Goal</span>
          <Segmented
            label="Goal"
            value={inputs.goal}
            onChange={(v) => setInput('goal', v)}
            options={[
              { value: 'min', label: 'Minimize' },
              { value: 'max', label: 'Maximize' },
            ]}
          />
        </div>
      )}

      <div className="grid-4">
        <Field label={method === 'secant' ? 'Graph from' : 'Left endpoint a'} value={inputs.a} onChange={(v) => setInput('a', v)} error={p.errors.a} />
        <Field label={method === 'secant' ? 'Graph to' : 'Right endpoint b'} value={inputs.b} onChange={(v) => setInput('b', v)} error={p.errors.b} />
        {method === 'secant' && (
          <>
            <Field label="First guess x₀" value={inputs.x0} onChange={(v) => setInput('x0', v)} error={p.errors.x0} />
            <Field label="Second guess x₁" value={inputs.x1} onChange={(v) => setInput('x1', v)} error={p.errors.x1} />
          </>
        )}
        {method !== 'secant' && (
          <>
            <Field label="Tolerance" value={inputs.tol} onChange={(v) => setInput('tol', v)} error={p.errors.tol} hint={p.warnings.tol} />
            <Field label="Max iterations" value={inputs.maxIter} onChange={(v) => setInput('maxIter', v)} error={p.errors.maxIter} inputMode="numeric" />
          </>
        )}
      </div>

      {p.errors.interval && (
        <div className="inline-alert" role="alert">
          <span>{p.errors.interval}</span>
          <button type="button" className="btn btn-sm" onClick={() => setInputs({ a: inputs.b, b: inputs.a })}>
            Swap a and b
          </button>
        </div>
      )}

      {method === 'secant' && (
        <>
          {p.errors.guesses && (
            <p className="msg error" role="alert">
              {p.errors.guesses}
            </p>
          )}
          <p className="small">
            <button type="button" className="link-btn" onClick={() => setInputs({ x0: inputs.a, x1: inputs.b })}>
              Use the graph range as the two guesses
            </button>
          </p>
          <div className="grid-4">
            <Field label="Tolerance" value={inputs.tol} onChange={(v) => setInput('tol', v)} error={p.errors.tol} hint={p.warnings.tol} />
            <Field label="Max iterations" value={inputs.maxIter} onChange={(v) => setInput('maxIter', v)} error={p.errors.maxIter} inputMode="numeric" />
          </div>
        </>
      )}

      <div className="tol-picks" role="group" aria-label="Common tolerances">
        <span className="muted small">Common tolerances:</span>
        {TOL_CHIPS.map((t) => (
          <button key={t} type="button" className={`link-btn mono ${inputs.tol === t ? 'active' : ''}`} aria-pressed={inputs.tol === t} onClick={() => setInput('tol', t)}>
            {t}
          </button>
        ))}
      </div>

      {method === 'versus' && (
        <>
          <Toggle checked={inputs.versusCustomGuesses} onChange={(v) => setInputs({ versusCustomGuesses: v })} label="Use my own starting guesses for Secant (otherwise it starts from a and b)" />
          {showGuesses && (
            <div className="grid-4">
              <Field label="First guess x₀" value={inputs.x0} onChange={(v) => setInput('x0', v)} error={p.errors.x0} />
              <Field label="Second guess x₁" value={inputs.x1} onChange={(v) => setInput('x1', v)} error={p.errors.x1} />
            </div>
          )}
          {showGuesses && p.errors.guesses && (
            <p className="msg error" role="alert">
              {p.errors.guesses}
            </p>
          )}
        </>
      )}

      <details className="more">
        <summary>More options</summary>
        <div className="more-body">
          <div className="grid-4">
            {method !== 'secant' && (
              <Select
                label="Bisection stops when"
                value={inputs.bisCriterion}
                onChange={(v) => setInput('bisCriterion', v)}
                options={[
                  { value: 'halfwidth', label: '(b − a)/2 < tolerance' },
                  { value: 'derivative', label: '|f′(c)| < tolerance' },
                  { value: 'either', label: 'Either one' },
                ]}
              />
            )}
            {method !== 'bisection' && (
              <Select
                label="Secant stops when"
                value={inputs.secCriterion}
                onChange={(v) => setInput('secCriterion', v)}
                options={[
                  { value: 'step', label: '|xₙ₊₁ − xₙ| < tolerance' },
                  { value: 'residual', label: method === 'secant' && inputs.secMode === 'root' ? '|f(xₙ₊₁)| < tolerance' : '|f′(xₙ₊₁)| < tolerance' },
                  { value: 'either', label: 'Either one' },
                ]}
              />
            )}
            <Select label="Decimal places" value={String(settings.decimals)} onChange={(v) => setSetting('decimals', Number(v))} options={DECIMALS} />
          </div>
          <Toggle checked={settings.sci} onChange={(v) => setSetting('sci', v)} label="Show very small numbers in scientific notation" />
          {method === 'bisection' || (method === 'secant' && inputs.secMode === 'root') ? (
            <Toggle checked={settings.showDf} onChange={(v) => setSetting('showDf', v)} label="Draw f′(x) on the graph" />
          ) : null}
          {method !== 'versus' && <Toggle checked={settings.showD2f} onChange={(v) => setSetting('showD2f', v)} label="Draw f″(x) on the graph" />}
        </div>
      </details>
    </div>
  );
}

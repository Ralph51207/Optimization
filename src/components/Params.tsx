import { useStore } from '../store/store';
import { useProblem } from '../store/useProblem';
import Icon from './Icon';
import { Field, Segmented, Select, Toggle } from './ui';

const TOL_CHIPS = ['1e-2', '1e-4', '1e-6', '1e-8'];

export default function Params({ method }: { method: 'bisection' | 'secant' | 'versus' }) {
  const inputs = useStore((s) => s.inputs);
  const setInput = useStore((s) => s.setInput);
  const setInputs = useStore((s) => s.setInputs);
  const settings = useStore((s) => s.settings);
  const setSetting = useStore((s) => s.setSetting);
  const p = useProblem();
  // The interval is always shown: Bisection uses it, Secant uses it as the view window.
  const showInterval = true;
  const showGuesses = method === 'secant' || (method === 'versus' && inputs.versusCustomGuesses);
  const usesGoal = method !== 'secant' || inputs.secMode === 'optimize';

  return (
    <div className="params">
      {showInterval && (
        <>
          <div className="grid-2">
            <Field label={method === 'secant' ? 'View from a' : 'Left endpoint a'} value={inputs.a} onChange={(v) => setInput('a', v)} error={p.errors.a} />
            <Field label={method === 'secant' ? 'View to b' : 'Right endpoint b'} value={inputs.b} onChange={(v) => setInput('b', v)} error={p.errors.b} />
          </div>
          {p.errors.interval && (
            <div className="inline-alert" role="alert">
              <Icon name="alert" size={14} />
              <span>{p.errors.interval}</span>
              <button type="button" className="btn btn-sm" onClick={() => setInputs({ a: inputs.b, b: inputs.a })}>
                <Icon name="swap" size={13} /> Swap
              </button>
            </div>
          )}
        </>
      )}

      {method === 'versus' && (
        <Toggle
          checked={inputs.versusCustomGuesses}
          onChange={(v) => setInputs(v ? { versusCustomGuesses: true } : { versusCustomGuesses: false })}
          label="Custom Secant guesses (default x₀ = a, x₁ = b)"
        />
      )}

      {showGuesses && (
        <>
          <div className="grid-2">
            <Field label="Initial guess x₀" value={inputs.x0} onChange={(v) => setInput('x0', v)} error={p.errors.x0} />
            <Field label="Initial guess x₁" value={inputs.x1} onChange={(v) => setInput('x1', v)} error={p.errors.x1} />
          </div>
          {p.errors.guesses && (
            <p className="msg error" role="alert">
              <Icon name="alert" size={13} /> {p.errors.guesses}
            </p>
          )}
          {method === 'secant' && (
            <button type="button" className="link-btn" onClick={() => setInputs({ x0: inputs.a, x1: inputs.b })}>
              Use a and b as guesses
            </button>
          )}
        </>
      )}

      {method === 'secant' && (
        <div className="field">
          <span className="label">Secant mode</span>
          <Segmented
            label="Secant mode"
            value={inputs.secMode}
            onChange={(v) => setInput('secMode', v)}
            options={[
              { value: 'optimize', label: "Optimize (on f′)" },
              { value: 'root', label: 'Root (on f)' },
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

      <Field
        label="Tolerance"
        value={inputs.tol}
        onChange={(v) => setInput('tol', v)}
        error={p.errors.tol}
        hint={p.warnings.tol}
      />
      <div className="chips" role="group" aria-label="Quick tolerance">
        {TOL_CHIPS.map((t) => (
          <button key={t} type="button" className={`chip-btn ${inputs.tol === t ? 'active' : ''}`} onClick={() => setInput('tol', t)}>
            {t}
          </button>
        ))}
      </div>

      <div className="grid-2">
        <Field label="Max iterations" value={inputs.maxIter} onChange={(v) => setInput('maxIter', v)} error={p.errors.maxIter} inputMode="numeric" />
        {method === 'bisection' && (
          <Select
            label="Stop when"
            value={inputs.bisCriterion}
            onChange={(v) => setInput('bisCriterion', v)}
            options={[
              { value: 'halfwidth', label: '(b − a)/2 < tol' },
              { value: 'derivative', label: "|f′(c)| < tol" },
              { value: 'either', label: 'Either' },
            ]}
          />
        )}
        {method === 'secant' && (
          <Select
            label="Stop when"
            value={inputs.secCriterion}
            onChange={(v) => setInput('secCriterion', v)}
            options={[
              { value: 'step', label: '|xₙ₊₁ − xₙ| < tol' },
              { value: 'residual', label: inputs.secMode === 'optimize' ? "|f′(xₙ₊₁)| < tol" : '|f(xₙ₊₁)| < tol' },
              { value: 'either', label: 'Either' },
            ]}
          />
        )}
        {method === 'versus' && (
          <Select
            label="Display decimals"
            value={String(settings.decimals)}
            onChange={(v) => setSetting('decimals', Number(v))}
            options={Array.from({ length: 11 }, (_, i) => ({ value: String(i + 2), label: String(i + 2) }))}
          />
        )}
      </div>

      {method !== 'versus' && (
        <details className="more">
          <summary>Display options</summary>
          <div className="more-body">
            <Select
              label="Display decimals"
              value={String(settings.decimals)}
              onChange={(v) => setSetting('decimals', Number(v))}
              options={Array.from({ length: 11 }, (_, i) => ({ value: String(i + 2), label: String(i + 2) }))}
            />
            <Toggle checked={settings.sci} onChange={(v) => setSetting('sci', v)} label="Scientific notation for tiny values" />
            {!(method === 'secant' && inputs.secMode === 'optimize') && (
              <Toggle checked={settings.showDf} onChange={(v) => setSetting('showDf', v)} label="Show f′(x) on graph" />
            )}
            <Toggle checked={settings.showD2f} onChange={(v) => setSetting('showD2f', v)} label="Show f″(x) on graph" />
          </div>
        </details>
      )}
    </div>
  );
}

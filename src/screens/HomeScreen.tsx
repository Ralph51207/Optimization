import { useStore } from '../store/store';
import { useProblem } from '../store/useProblem';
import { navigate } from '../lib/useRoute';
import FunctionInput from '../components/FunctionInput';
import { Field, Segmented } from '../components/ui';

/** The five examples offered on Home. */
const HOME_EXAMPLES = ['parabola', 'quartic', 'cos', 'wiggle', 'abs'];

export default function HomeScreen() {
  const inputs = useStore((s) => s.inputs);
  const setInput = useStore((s) => s.setInput);
  const setInputs = useStore((s) => s.setInputs);
  const setAutoRun = useStore((s) => s.setAutoRun);
  const p = useProblem();

  const start = () => {
    setAutoRun(true);
    navigate('bisection');
  };

  return (
    <div className="page">
      <header className="page-head">
        <h1>Find the minimum of a function</h1>
        <p className="lead">
          Enter a function of x and an interval that contains the minimum. The Bisection method narrows the interval step by step, and you can follow each step on the
          graph and in the table.
        </p>
      </header>

      <form
        className="section home-form"
        onSubmit={(e) => {
          e.preventDefault();
          start();
        }}
      >
        <FunctionInput presetIds={HOME_EXAMPLES} />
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
        <div className="grid-4">
          <Field label="Left endpoint a" value={inputs.a} onChange={(v) => setInput('a', v)} error={p.errors.a} />
          <Field label="Right endpoint b" value={inputs.b} onChange={(v) => setInput('b', v)} error={p.errors.b} />
          <Field label="Tolerance" value={inputs.tol} onChange={(v) => setInput('tol', v)} error={p.errors.tol} />
        </div>
        {p.errors.interval && (
          <div className="inline-alert" role="alert">
            <span>{p.errors.interval}</span>
            <button type="button" className="btn btn-sm" onClick={() => setInputs({ a: inputs.b, b: inputs.a })}>
              Swap a and b
            </button>
          </div>
        )}
        <div className="run-row">
          <button type="submit" className="btn btn-primary">
            {inputs.goal === 'min' ? 'Find minimum' : 'Find maximum'}
          </button>
        </div>
      </form>

      <section className="section">
        <h2>Other pages</h2>
        <ul className="plain-list">
          <li>
            <a href="#/secant">Secant method</a>: a faster method that needs two starting guesses instead of an interval.
          </li>
          <li>
            <a href="#/versus">Compare both methods</a> on the same function, or on all the examples at once.
          </li>
          <li>
            <a href="#/levels">Levels</a>: short challenges where you earn stars.
          </li>
          <li>
            <a href="#/help">Help</a> explains how each method works and how to read the table.
          </li>
        </ul>
      </section>
    </div>
  );
}

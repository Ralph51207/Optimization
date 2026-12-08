import { useEffect, useId, useMemo, useRef, useState } from 'react';
import katex from 'katex';
import { useStore } from '../store/store';
import { useProblem } from '../store/useProblem';
import { exprToPoly, polyToExpr } from '../parser/parse';
import { parseNum } from '../lib/numbers';
import { CATEGORIES, PRESETS } from '../content/presets';
import { Segmented } from './ui';

const KEYS: { label: string; insert: string; caret?: number }[] = [
  { label: 'x', insert: 'x' },
  { label: 'xⁿ', insert: '^' },
  { label: '( )', insert: '()', caret: 1 },
  { label: 'sin', insert: 'sin()', caret: 4 },
  { label: 'cos', insert: 'cos()', caret: 4 },
  { label: 'exp', insert: 'exp()', caret: 4 },
  { label: 'ln', insert: 'ln()', caret: 3 },
  { label: '√', insert: 'sqrt()', caret: 5 },
  { label: '|x|', insert: 'abs()', caret: 4 },
  { label: 'π', insert: 'pi' },
  { label: 'e', insert: 'e' },
];

function Tex({ tex, className }: { tex: string; className?: string }) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(tex, { throwOnError: false, displayMode: false });
    } catch {
      return '';
    }
  }, [tex]);
  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** `presetIds` limits the example list (Home shows five); without it every example is listed by category. */
export default function FunctionInput({ showPresets = true, presetIds }: { showPresets?: boolean; presetIds?: string[] }) {
  const inputs = useStore((s) => s.inputs);
  const setInput = useStore((s) => s.setInput);
  const setInputs = useStore((s) => s.setInputs);
  const loadPreset = useStore((s) => s.loadPreset);
  const problem = useProblem();
  const ref = useRef<HTMLInputElement>(null);
  const id = useId();
  const [draft, setDraft] = useState(inputs.expr);

  // keep local draft in sync with external changes (presets, polynomial tab)
  useEffect(() => setDraft(inputs.expr), [inputs.expr]);
  // debounce commits so typing stays smooth
  useEffect(() => {
    if (draft === inputs.expr) return;
    const t = setTimeout(() => setInput('expr', draft), 180);
    return () => clearTimeout(t);
  }, [draft]); // eslint-disable-line react-hooks/exhaustive-deps

  const insert = (k: (typeof KEYS)[number]) => {
    const el = ref.current;
    const start = el?.selectionStart ?? draft.length;
    const end = el?.selectionEnd ?? draft.length;
    const next = draft.slice(0, start) + k.insert + draft.slice(end);
    setDraft(next);
    setInput('expr', next);
    const caret = start + (k.caret ?? k.insert.length);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(caret, caret);
    });
  };

  const switchTab = (tab: 'expr' | 'poly') => {
    if (tab === inputs.inputTab) return;
    if (tab === 'expr') {
      setInputs({ inputTab: 'expr', expr: polyToExpr(inputs.polyCoeffs.map((c) => parseNum(c) || 0)) });
    } else {
      const coeffs = exprToPoly(inputs.expr);
      setInputs({ inputTab: 'poly', ...(coeffs ? { polyCoeffs: coeffs.map((c) => String(Number(c.toPrecision(12)))) } : {}) });
    }
  };

  const degree = inputs.polyCoeffs.length - 1;
  const setDegree = (d: number) => {
    const cur = inputs.polyCoeffs;
    const next = d + 1 > cur.length ? [...Array(d + 1 - cur.length).fill('0'), ...cur] : cur.slice(cur.length - (d + 1));
    setInput('polyCoeffs', next);
  };

  const presetId = PRESETS.find((p) => p.expr.replace(/\s/g, '') === problem.exprText.replace(/\s/g, ''))?.id ?? '';

  return (
    <div className="fn-input">
      {showPresets && (
        <div className="field">
          <label htmlFor={`${id}-preset`}>Example</label>
          <select
            id={`${id}-preset`}
            value={presetId}
            onChange={(e) => {
              const p = PRESETS.find((q) => q.id === e.target.value);
              if (p) loadPreset(p);
            }}
          >
            <option value="">Choose an example function</option>
            {presetIds
              ? presetIds.map((pid) => {
                  const p = PRESETS.find((q) => q.id === pid)!;
                  return (
                    <option key={p.id} value={p.id}>
                      {p.expr} on [{p.a}, {p.b}]
                    </option>
                  );
                })
              : CATEGORIES.map((cat) => (
                  <optgroup key={cat} label={cat}>
                    {PRESETS.filter((p) => p.category === cat).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.expr} on [{p.a}, {p.b}]
                        {p.trap ? ' (hard case)' : ''}
                      </option>
                    ))}
                  </optgroup>
                ))}
          </select>
        </div>
      )}

      <Segmented
        label="How to enter the function"
        value={inputs.inputTab}
        onChange={switchTab}
        options={[
          { value: 'expr', label: 'Type a formula' },
          { value: 'poly', label: 'Enter coefficients' },
        ]}
      />

      {inputs.inputTab === 'expr' ? (
        <div className={`field ${problem.errors.expr ? 'has-error' : ''}`}>
          <label htmlFor={`${id}-expr`}>f(x) =</label>
          <div className="field-row expr-row">
            <input
              id={`${id}-expr`}
              ref={ref}
              className="expr-input"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => setInput('expr', draft)}
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="off"
              aria-invalid={!!problem.errors.expr}
              aria-describedby={`${id}-expr-msg`}
              placeholder="For example (x-2)^2 or cos(x)"
            />
          </div>
          <div className="keypad" role="group" aria-label="Insert a symbol">
            {KEYS.map((k) => (
              <button key={k.label} type="button" onClick={() => insert(k)} aria-label={`Insert ${k.insert}`}>
                {k.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="poly">
          <div className="field">
            <label htmlFor={`${id}-deg`}>Degree of the polynomial</label>
            <select id={`${id}-deg`} value={degree} onChange={(e) => setDegree(Number(e.target.value))}>
              {Array.from({ length: 10 }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div className="coef-grid">
            {inputs.polyCoeffs.map((c, i) => {
              const p = degree - i;
              return (
                <div className="coef" key={i}>
                  <label htmlFor={`${id}-c${i}`}>
                    a<sub>{p}</sub>
                    <span className="coef-pow">{p === 0 ? '' : p === 1 ? 'x' : `x^${p}`}</span>
                  </label>
                  <input
                    id={`${id}-c${i}`}
                    value={c}
                    inputMode="decimal"
                    aria-invalid={c.trim() !== '' && !Number.isFinite(parseNum(c))}
                    onChange={(e) => {
                      const next = [...inputs.polyCoeffs];
                      next[i] = e.target.value;
                      setInput('polyCoeffs', next);
                    }}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="preview" aria-live="polite" id={`${id}-expr-msg`}>
        {problem.parsed.ok ? (
          <>
            <div className="tex-line">
              <span className="tex-label">f(x) =</span>
              <Tex tex={problem.parsed.tex} />
            </div>
            {problem.parsed.derivativeTex && (
              <div className="tex-line sub">
                <span className="tex-label">f′(x) =</span>
                <Tex tex={problem.parsed.derivativeTex} />
              </div>
            )}
            {problem.parsed.bundle.derivativeSource === 'numerical' && (
              <p className="msg hint">f′ could not be found exactly, so it is estimated numerically.</p>
            )}
          </>
        ) : (
          <p className="msg error">{problem.parsed.error}</p>
        )}
      </div>
    </div>
  );
}

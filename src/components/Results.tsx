import type { ReactNode } from 'react';
import type { RunResult } from '../engine/types';
import { fmt } from '../lib/format';
import { CopyButton, Empty, statusMeta } from './ui';

const CLASS_LABEL = {
  'local-min': 'Local minimum',
  'local-max': 'Local maximum',
  inconclusive: 'Unclear (f″ is about 0, so it may be a saddle point)',
  'n/a': 'Root',
} as const;

function Row({ label, value, raw, decimals, sci, copy = true }: { label: string; value?: number; raw?: string; decimals: number; sci: boolean; copy?: boolean }) {
  const text = raw ?? fmt(value, decimals, sci);
  return (
    <div className="res-row">
      <dt>{label}</dt>
      <dd>
        <span className="num">{text}</span>
        {copy && <CopyButton text={value !== undefined ? String(value) : text} label={`Copy ${label}`} />}
      </dd>
    </div>
  );
}

export default function Results({ run, decimals, sci, extra }: { run: RunResult | null; decimals: number; sci: boolean; extra?: ReactNode }) {
  if (!run) return <Empty>Run the method to see the result here.</Empty>;
  const m = statusMeta(run.status);
  const s = run.summary;
  const optimize = run.mode === 'optimize';
  const xLabel = optimize ? (run.config.goal === 'max' ? 'Maximizer x*' : 'Minimizer x*') : 'Root x*';
  return (
    <div className="results">
      <div className={`status ${m.kind}`} role="status" aria-live="polite">
        {run.status === 'CONVERGED' ? run.message : (
          <>
            <strong>{m.label}.</strong> {run.message}
          </>
        )}
      </div>
      {extra}
      {run.notes.length > 0 && (
        <ul className="notes">
          {run.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
      {s && (
        <dl className="res-grid">
          <Row label={xLabel} value={s.x} decimals={decimals} sci={sci} />
          <Row label="f(x*)" value={s.fx} decimals={decimals} sci={sci} />
          <Row label="f′(x*)" value={s.dfx} decimals={decimals} sci={sci} />
          <Row label="f″(x*)" value={s.d2fx} decimals={decimals} sci={sci} />
          <Row label="Iterations" raw={String(s.iterations)} decimals={decimals} sci={sci} copy={false} />
          {run.method === 'bisection' && s.finalInterval && (
            <Row label="Final interval" raw={`[${fmt(s.finalInterval[0], decimals, sci)}, ${fmt(s.finalInterval[1], decimals, sci)}]`} decimals={decimals} sci={sci} />
          )}
          <Row label={run.method === 'bisection' ? 'Error bound' : 'Last step size'} value={s.finalError} decimals={decimals} sci={true} />
          {s.classification !== 'n/a' && <Row label="Type of point" raw={CLASS_LABEL[s.classification]} decimals={decimals} sci={sci} copy={false} />}
          <Row label="Function evaluations" raw={`${run.evals.f} of f, ${run.evals.df} of f′`} decimals={decimals} sci={sci} copy={false} />
          {run.derivativeSource === 'numerical' && (
            <Row label="Derivative" raw="Estimated numerically" decimals={decimals} sci={sci} copy={false} />
          )}
        </dl>
      )}
    </div>
  );
}

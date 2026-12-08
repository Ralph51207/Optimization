import type { ReactNode } from 'react';
import type { RunResult } from '../engine/types';
import { fmt } from '../lib/format';
import Icon from './Icon';
import { CopyButton, Empty, StatusPill, statusMeta } from './ui';

const CLASS_LABEL = {
  'local-min': 'Local minimum',
  'local-max': 'Local maximum',
  inconclusive: 'Inconclusive / possible saddle',
  'n/a': 'Root (no classification)',
} as const;

function Row({ label, value, raw, decimals, sci }: { label: ReactNode; value?: number; raw?: string; decimals: number; sci: boolean }) {
  const text = raw ?? fmt(value, decimals, sci);
  return (
    <div className="res-row">
      <dt>{label}</dt>
      <dd>
        <span className="num">{text}</span>
        <CopyButton text={value !== undefined ? String(value) : text} label={`Copy ${typeof label === 'string' ? label : 'value'}`} />
      </dd>
    </div>
  );
}

export default function Results({ run, decimals, sci, extra }: { run: RunResult | null; decimals: number; sci: boolean; extra?: ReactNode }) {
  if (!run) return <Empty>Press START to see results here.</Empty>;
  const m = statusMeta(run.status);
  const s = run.summary;
  const optimize = run.mode === 'optimize';
  return (
    <div className="results">
      <div className={`status-banner ${m.kind}`} role="status" aria-live="polite">
        <StatusPill status={run.status} />
        <p>{run.message}</p>
      </div>
      {extra}
      {run.notes.length > 0 && (
        <ul className="notes">
          {run.notes.map((n) => (
            <li key={n}>
              <Icon name="info" size={13} /> {n}
            </li>
          ))}
        </ul>
      )}
      {s && (
        <>
          <div className="badges-row">
            {s.classification !== 'n/a' && (
              <span className={`chip ${s.classification === 'local-min' ? '' : 'chip-outline'}`}>
                <Icon name={s.classification === 'inconclusive' ? 'info' : 'target'} size={12} /> {CLASS_LABEL[s.classification]}
              </span>
            )}
            <span className={`chip ${run.derivativeSource === 'numerical' ? 'chip-outline' : 'chip-ghost'}`}>f′: {run.derivativeSource}</span>
          </div>
          <dl className="res-grid">
            <Row label="Iterations used" raw={String(s.iterations)} decimals={decimals} sci={sci} />
            <Row label={optimize ? (run.config.goal === 'max' ? 'Approx. maximizer x*' : 'Approx. minimizer x*') : 'Approx. root x*'} value={s.x} decimals={decimals} sci={sci} />
            <Row label="f(x*)" value={s.fx} decimals={decimals} sci={sci} />
            <Row label="f′(x*)" value={s.dfx} decimals={decimals} sci={sci} />
            <Row label="f″(x*)" value={s.d2fx} decimals={decimals} sci={sci} />
            {run.method === 'bisection' && s.finalInterval && (
              <Row label="Final interval" raw={`[${fmt(s.finalInterval[0], decimals, sci)}, ${fmt(s.finalInterval[1], decimals, sci)}]`} decimals={decimals} sci={sci} />
            )}
            <Row label={run.method === 'bisection' ? 'Final error bound' : 'Last step size'} value={s.finalError} decimals={decimals} sci={true} />
            <Row label="Evaluations (f / f′)" raw={`${run.evals.f} / ${run.evals.df}`} decimals={decimals} sci={sci} />
          </dl>
        </>
      )}
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import type { RunResult } from '../engine/types';
import { tableFor } from '../lib/tableDefs';
import { fmt } from '../lib/format';
import { copyText, downloadText, toCSV } from '../lib/download';
import Icon from './Icon';
import { Empty } from './ui';

export default function IterationTable({
  run,
  step,
  onStep,
  decimals,
  sci,
  filename,
  maxHeight = 420,
}: {
  run: RunResult | null;
  step: number;
  onStep: (s: number) => void;
  decimals: number;
  sci: boolean;
  filename: string;
  maxHeight?: number;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);

  // keep the current row visible inside the table only (never scroll the page)
  useEffect(() => {
    const box = scroller.current;
    if (!box) return;
    const row = box.querySelector<HTMLTableRowElement>(`tr[data-step="${step}"]`);
    if (!row) return;
    const head = box.querySelector('thead')?.getBoundingClientRect().height ?? 0;
    const top = row.offsetTop - head;
    const bottom = row.offsetTop + row.offsetHeight;
    if (top < box.scrollTop) box.scrollTop = top;
    else if (bottom > box.scrollTop + box.clientHeight) box.scrollTop = bottom - box.clientHeight;
  }, [step, run]);

  if (!run || run.iterations.length === 0) {
    return <Empty>{run ? 'No iterations were run. Check the status message above.' : 'Press START to see iterations here.'}</Empty>;
  }
  const def = tableFor(run);
  const last = run.iterations.length;

  return (
    <div className="table-block">
      <div className="table-tools">
        <span className="muted small">{last} row{last === 1 ? '' : 's'} · click a row to jump the graph</span>
        <div className="spacer" />
        <button
          type="button"
          className="btn btn-sm btn-ghost"
          onClick={() => downloadText(`${filename}.csv`, toCSV(def.headers, def.rows))}
        >
          <Icon name="download" size={13} /> CSV
        </button>
        <button
          type="button"
          className="btn btn-sm btn-ghost"
          onClick={async () => {
            if (await copyText(toCSV(def.headers, def.rows, '\t'))) {
              setCopied(true);
              setTimeout(() => setCopied(false), 1400);
            }
          }}
        >
          <Icon name={copied ? 'check' : 'copy'} size={13} /> {copied ? 'Copied' : 'Copy TSV'}
        </button>
      </div>
      <div className="table-scroll" ref={scroller} style={{ maxHeight }} tabIndex={0} aria-label="Iteration table">
        <table className="iter-table">
          <thead>
            <tr>
              {def.headers.map((h, i) => (
                <th key={h} scope="col" className={def.numeric[i] ? 'num' : ''}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {def.rows.map((r, ri) => {
              const n = ri + 1;
              const isFinal = n === last;
              return (
                <tr
                  key={n}
                  data-step={n}
                  className={`${n === step ? 'current' : ''} ${n > step ? 'future' : ''}`}
                  onClick={() => onStep(n)}
                  aria-current={n === step ? 'step' : undefined}
                >
                  {r.map((cell, ci) => (
                    <td key={ci} className={def.numeric[ci] ? 'num' : `tag tag-${String(cell).toLowerCase()}`}>
                      {ci === 0 ? (
                        <span className="n-cell">
                          {isFinal && <Icon name="flag" size={12} className="final-flag" />}
                          {cell}
                        </span>
                      ) : typeof cell === 'number' ? (
                        fmt(cell, decimals, sci)
                      ) : (
                        cell
                      )}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

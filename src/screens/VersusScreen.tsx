import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../store/store';
import { useProblem } from '../store/useProblem';
import {
  bisectionErrors,
  referenceAnswer,
  runBisection,
  runSecant,
  scoreboard,
  secantErrors,
  succeeded,
  verdict,
  type BisectionRun,
  type FunctionBundle,
  type SecantRun,
  type Winner,
} from '../engine';
import Graph from '../graph/Graph';
import { versusPanels } from '../graph/overlays';
import ConvergenceChart from '../graph/ConvergenceChart';
import FunctionInput from '../components/FunctionInput';
import Params from '../components/Params';
import IterationTable from '../components/IterationTable';
import PlaybackBar from '../components/PlaybackBar';
import { Empty, Panel, Segmented, Select, StatusPill, statusMeta } from '../components/ui';
import { usePlayback } from '../lib/usePlayback';
import { useShortcuts } from '../lib/useShortcuts';
import { useMedia, useReducedMotion } from '../lib/useMedia';
import { fmt, short } from '../lib/format';
import { CATEGORIES, PRESETS, type Category } from '../content/presets';
import { parseCached } from '../lib/parseCache';
import { downloadText, toCSV } from '../lib/download';

interface Duel {
  bis: BisectionRun;
  sec: SecantRun;
  ref: number;
  fb: FunctionBundle;
  a: number;
  b: number;
  x0: number;
  x1: number;
  tol: number;
}

export default function VersusScreen({ sub }: { sub: string }) {
  const tab = sub === 'arena' ? 'arena' : 'duel';
  return (
    <div className="page">
      <header className="page-head">
        <h1>Compare both methods</h1>
        <p className="lead">Run Bisection and Secant on the same function with the same tolerance, and see which one does better.</p>
        <nav className="tabs" aria-label="Comparison view">
          <a href="#/versus" aria-current={tab === 'duel' ? 'page' : undefined}>
            One function
          </a>
          <a href="#/versus/arena" aria-current={tab === 'arena' ? 'page' : undefined}>
            All example functions
          </a>
        </nav>
      </header>
      {tab === 'duel' ? <Duel /> : <Arena />}
    </div>
  );
}

function WinnerCell({ w, me }: { w: Winner; me: 'bisection' | 'secant' }) {
  if (w === 'tie') return <span className="win">(tie)</span>;
  if (w === me) return <span className="win best">(better)</span>;
  return null;
}

function Duel() {
  const inputs = useStore((s) => s.inputs);
  const settings = useStore((s) => s.settings);
  const setSetting = useStore((s) => s.setSetting);
  const award = useStore((s) => s.award);
  const problem = useProblem();
  const reduced = useReducedMotion();
  const mobile = useMedia('(max-width: 900px)');
  const [duel, setDuel] = useState<Duel | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [tableTab, setTableTab] = useState<'bisection' | 'secant'>('bisection');
  const [fitNonce, setFitNonce] = useState(0);
  const autoplay = useRef(false);

  const total = duel ? Math.max(duel.bis.iterations.length, duel.sec.iterations.length) : 0;
  const pb = usePlayback(total, settings.speed, (s) => setSetting('speed', s));

  const run = () => {
    const e = problem.errors;
    const custom = inputs.versusCustomGuesses;
    const blocking = e.expr ?? e.a ?? e.b ?? e.interval ?? e.tol ?? e.maxIter ?? (custom ? e.x0 ?? e.x1 ?? e.guesses : undefined);
    if (blocking || !problem.parsed.ok) {
      setFormError(blocking ?? 'Please fix the function first.');
      return;
    }
    setFormError(null);
    const fb = problem.parsed.bundle;
    const { a, b, tol, maxIter } = problem;
    const x0 = custom ? problem.x0 : a;
    const x1 = custom ? problem.x1 : b;
    const bis = runBisection(fb, { fnText: problem.exprText, a, b, tol, maxIter, criterion: inputs.bisCriterion, goal: inputs.goal });
    const sec = runSecant(fb, { fnText: problem.exprText, x0, x1, tol, maxIter, criterion: inputs.secCriterion, goal: inputs.goal, mode: 'optimize', windowWidth: b - a });
    const ref = referenceAnswer(fb, a, b, inputs.goal, x0, x1);
    autoplay.current = !reduced;
    setDuel({ bis, sec, ref, fb, a, b, x0, x1, tol });
    award('showdown');
  };

  useEffect(() => {
    if (!duel) return;
    if (autoplay.current) {
      pb.reset();
      pb.play();
    } else pb.end();
  }, [duel]); // eslint-disable-line react-hooks/exhaustive-deps

  useShortcuts(pb, { onFit: () => setFitNonce((n) => n + 1), onRun: run });

  const fb = duel?.fb ?? (problem.parsed.ok ? problem.parsed.bundle : null);
  const a = duel?.a ?? (Number.isFinite(problem.a) ? problem.a : -5);
  const b = duel?.b ?? (Number.isFinite(problem.b) && problem.b > a ? problem.b : a + 10);
  const x0 = duel?.x0 ?? a;
  const x1 = duel?.x1 ?? b;
  const panels = useMemo(() => (fb ? versusPanels(duel?.bis ?? null, duel?.sec ?? null, fb, pb.step, a, b, x0, x1) : []), [fb, duel, pb.step, a, b, x0, x1]);
  const sb = duel ? scoreboard(duel.bis, duel.sec) : null;
  const series = useMemo(
    () =>
      duel && Number.isFinite(duel.ref)
        ? [
            { name: 'Bisection', errors: bisectionErrors(duel.bis, duel.ref), tone: 'accent' as const, shape: 'square' as const },
            { name: 'Secant', errors: secantErrors(duel.sec, duel.ref), tone: 'paper' as const, dashed: true, shape: 'diamond' as const },
          ]
        : [],
    [duel],
  );

  const sRow = (lbl: string, bv: React.ReactNode, sv: React.ReactNode, w?: Winner) => (
    <tr>
      <th scope="row">{lbl}</th>
      <td className="num">
        {bv} {w && <WinnerCell w={w} me="bisection" />}
      </td>
      <td className="num">
        {sv} {w && <WinnerCell w={w} me="secant" />}
      </td>
    </tr>
  );
  const d = settings.decimals;
  const cls = (r: BisectionRun | SecantRun) =>
    r.summary ? { 'local-min': 'Local minimum', 'local-max': 'Local maximum', inconclusive: 'Unclear', 'n/a': '—' }[r.summary.classification] : '—';

  return (
    <>
      <Panel title="Function" id="vs-inputs">
        <FunctionInput />
        <Params method="versus" />
        <div className="run-row">
          <button type="button" className="btn btn-primary" onClick={run}>
            Run both
          </button>
          {formError && (
            <p className="msg error" role="alert">
              {formError}
            </p>
          )}
        </div>
      </Panel>

      <Panel title="Result" id="score">
        {duel && sb ? (
          <>
            <p className="verdict" aria-live="polite">
              {verdict(duel.bis, duel.sec, duel.tol)}
            </p>
            <div className="table-scroll">
              <table className="score-table">
                <thead>
                  <tr>
                    <th scope="col"></th>
                    <th scope="col" className="num">Bisection</th>
                    <th scope="col" className="num">Secant</th>
                  </tr>
                </thead>
                <tbody>
                  {sRow('Status', <StatusPill status={duel.bis.status} />, <StatusPill status={duel.sec.status} />)}
                  {sRow('Iterations', duel.bis.iterations.length, duel.sec.iterations.length, sb.fewestIterations)}
                  {sRow('x*', fmt(duel.bis.summary?.x, d), fmt(duel.sec.summary?.x, d))}
                  {sRow('f(x*)', fmt(duel.bis.summary?.fx, d), fmt(duel.sec.summary?.fx, d))}
                  {sRow('|f′(x*)|', fmt(duel.bis.summary ? Math.abs(duel.bis.summary.dfx) : undefined, d, true), fmt(duel.sec.summary ? Math.abs(duel.sec.summary.dfx) : undefined, d, true), sb.smallestGradient)}
                  {sRow('Evaluations of f and f′', `${duel.bis.evals.f} and ${duel.bis.evals.df}`, `${duel.sec.evals.f} and ${duel.sec.evals.df}`, sb.fewestEvaluations)}
                  {sRow('Type of point', cls(duel.bis), cls(duel.sec))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <Empty>Press Run both to compare the two methods.</Empty>
        )}
      </Panel>

      <Panel
        title="Graph"
        id="vs-graph"
        actions={
          <div className="legend">
            <span className="legend-item accent">
              <span className="legend-mark square" aria-hidden /> Bisection
            </span>
            <span className="legend-item paper">
              <span className="legend-mark diamond dashed" aria-hidden /> Secant
            </span>
          </div>
        }
      >
        {fb ? (
          <Graph
            panels={panels}
            fitRange={[Math.min(a, x0, x1), Math.max(b, x0, x1)]}
            fitKey={`${problem.exprText}|${duel ? duel.a + ',' + duel.b : ''}`}
            fitNonce={fitNonce}
            height={mobile ? 420 : 500}
            ariaLabel={`Graph of f(x) = ${problem.exprText} with the steps of both methods.${duel?.bis.summary ? ` Bisection x* ≈ ${short(duel.bis.summary.x, 5)}.` : ''}${duel?.sec.summary ? ` Secant x* ≈ ${short(duel.sec.summary.x, 5)}.` : ''}`}
          />
        ) : (
          <p className="empty">The graph appears once the function is valid.</p>
        )}
        <PlaybackBar pb={pb} />
      </Panel>

      <Panel title="Error at each step" id="conv">
        {duel ? (
          Number.isFinite(duel.ref) ? (
            <>
              <ConvergenceChart series={series} step={pb.step} />
              <p className="small muted">
                The error is measured against x_ref = {fmt(duel.ref, 12)}, found with a very small tolerance. Bisection halves its error each step. Secant&apos;s error
                falls faster once it is close.
              </p>
            </>
          ) : (
            <Empty>Neither method converged, so there is no reference answer to measure the error against.</Empty>
          )
        ) : (
          <Empty>Press Run both to see how fast each method closes in on the answer.</Empty>
        )}
      </Panel>

      <Panel
        title="Iterations"
        id="vs-tables"
        actions={
          <Segmented
            label="Which method's table"
            value={tableTab}
            onChange={setTableTab}
            options={[
              { value: 'bisection', label: 'Bisection' },
              { value: 'secant', label: 'Secant' },
            ]}
          />
        }
      >
        <IterationTable
          run={duel ? (tableTab === 'bisection' ? duel.bis : duel.sec) : null}
          step={pb.step}
          onStep={pb.setStep}
          decimals={settings.decimals}
          sci={settings.sci}
          filename={`versus-${tableTab}`}
          maxHeight={360}
        />
      </Panel>
    </>
  );
}

interface ArenaRow {
  id: string;
  expr: string;
  interval: string;
  category: Category;
  bIters: number | null;
  sIters: number | null;
  bStatus: string;
  sStatus: string;
  winner: string;
  notes: string;
}

function Arena() {
  const inputs = useStore((s) => s.inputs);
  const award = useStore((s) => s.award);
  const problem = useProblem();
  const [rows, setRows] = useState<ArenaRow[] | null>(null);
  const [filter, setFilter] = useState<'All' | Category>('All');
  const tol = Number.isFinite(problem.tol) && problem.tol > 0 ? problem.tol : 1e-4;
  const maxIter = Number.isFinite(problem.maxIter) ? problem.maxIter : 50;

  const runAll = () => {
    const out: ArenaRow[] = PRESETS.map((p) => {
      const pr = parseCached(p.expr);
      if (!pr.ok) {
        return { id: p.id, expr: p.expr, interval: `[${p.a}, ${p.b}]`, category: p.category, bIters: null, sIters: null, bStatus: 'INVALID_INPUT', sStatus: 'INVALID_INPUT', winner: '—', notes: pr.error };
      }
      const fb = pr.bundle;
      const bis = runBisection(fb, { fnText: p.expr, a: p.a, b: p.b, tol, maxIter, criterion: 'halfwidth', goal: 'min' });
      const sec = runSecant(fb, { fnText: p.expr, x0: p.a, x1: p.b, tol, maxIter, criterion: 'step', goal: 'min', mode: 'optimize', windowWidth: p.b - p.a });
      const bOk = succeeded(bis);
      const sOk = succeeded(sec);
      const notes: string[] = [];
      const wrongKind = (r: typeof sec | typeof bis) =>
        r.summary?.classification === 'local-max' ? 'found a local maximum' : 'stopped at a flat point';
      if (!bOk) notes.push(bis.status === 'CONVERGED' ? `Bisection ${wrongKind(bis)}.` : `Bisection failed: ${statusMeta(bis.status).label.toLowerCase()}.`);
      if (!sOk) notes.push(sec.status === 'CONVERGED' ? `Secant ${wrongKind(sec)} at x ≈ ${short(sec.summary!.x, 4)}.` : `Secant failed: ${statusMeta(sec.status).label.toLowerCase()}.`);
      if (bOk && sOk) {
        const same = Math.abs(bis.summary!.x - sec.summary!.x) < Math.max(10 * tol, 1e-6);
        notes.push(same ? 'Both found the same answer.' : 'They found different local minima.');
      }
      let winner = '—';
      if (bOk && sOk) winner = bis.iterations.length < sec.iterations.length ? 'Bisection' : sec.iterations.length < bis.iterations.length ? 'Secant' : 'Tie';
      else if (bOk) winner = 'Bisection';
      else if (sOk) winner = 'Secant';
      return {
        id: p.id,
        expr: p.expr,
        interval: `[${p.a}, ${p.b}]`,
        category: p.category,
        bIters: bOk ? bis.iterations.length : null,
        sIters: sOk ? sec.iterations.length : null,
        bStatus: bis.status,
        sStatus: sec.status,
        winner,
        notes: notes.join('; '),
      };
    });
    setRows(out);
    award('arena');
  };

  const shown = rows?.filter((r) => filter === 'All' || r.category === filter) ?? [];
  const summary = CATEGORIES.map((c) => {
    const rs = (rows ?? []).filter((r) => r.category === c);
    const avg = (v: (number | null)[]) => {
      const ok = v.filter((x): x is number => x !== null);
      return ok.length ? (ok.reduce((s, x) => s + x, 0) / ok.length).toFixed(1) : '—';
    };
    return {
      c,
      n: rs.length,
      bAvg: avg(rs.map((r) => r.bIters)),
      sAvg: avg(rs.map((r) => r.sIters)),
      bFail: rs.filter((r) => r.bIters === null).length,
      sFail: rs.filter((r) => r.sIters === null).length,
    };
  });

  const exportCsv = () => {
    if (!rows) return;
    downloadText(
      'arena-results.csv',
      toCSV(
        ['Function', 'Category', 'Interval', 'Bisection iters', 'Secant iters', 'Bisection status', 'Secant status', 'Winner', 'Notes'],
        rows.map((r) => [r.expr, r.category, r.interval, r.bIters ?? '', r.sIters ?? '', r.bStatus, r.sStatus, r.winner, r.notes]),
      ),
    );
  };

  return (
    <>
      <Panel
        title="All example functions"
        id="arena"
        actions={
          rows && (
            <button type="button" className="btn btn-sm" onClick={exportCsv}>
              Download CSV
            </button>
          )
        }
      >
        <p>
          This runs both methods on all {PRESETS.length} example functions, to minimize each one with tolerance <span className="mono">{inputs.tol}</span> and at most {maxIter}{' '}
          iterations. Secant starts from a and b.
        </p>
        <div className="run-row">
          <button type="button" className="btn btn-primary" onClick={runAll}>
            {rows ? 'Run all again' : 'Run all'}
          </button>
        </div>
        {rows && (
          <>
            <Select
              label="Show"
              value={filter}
              onChange={setFilter}
              options={[{ value: 'All' as const, label: 'All types' }, ...CATEGORIES.map((c) => ({ value: c, label: c }))]}
            />
            <div className="table-scroll">
              <table className="iter-table arena-table">
                <thead>
                  <tr>
                    <th scope="col">Function</th>
                    <th scope="col">Type</th>
                    <th scope="col">Interval</th>
                    <th scope="col" className="num">Bisection iterations</th>
                    <th scope="col" className="num">Secant iterations</th>
                    <th scope="col">Faster</th>
                    <th scope="col">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.id}>
                      <td className="mono">{r.expr}</td>
                      <td>{r.category}</td>
                      <td className="mono">{r.interval}</td>
                      <td className="num">{r.bIters ?? 'failed'}</td>
                      <td className="num">{r.sIters ?? 'failed'}</td>
                      <td>{r.winner}</td>
                      <td className="text-wrap">{r.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Panel>

      {rows && (
        <Panel title="By type of function" id="arena-sum">
          <div className="table-scroll">
            <table className="iter-table">
              <thead>
                <tr>
                  <th scope="col">Type</th>
                  <th scope="col" className="num">Functions</th>
                  <th scope="col" className="num">Average Bisection iterations</th>
                  <th scope="col" className="num">Average Secant iterations</th>
                  <th scope="col" className="num">Bisection failures</th>
                  <th scope="col" className="num">Secant failures</th>
                </tr>
              </thead>
              <tbody>
                {summary.map((s) => (
                  <tr key={s.c}>
                    <td>{s.c}</td>
                    <td className="num">{s.n}</td>
                    <td className="num">{s.bAvg}</td>
                    <td className="num">{s.sAvg}</td>
                    <td className="num">{s.bFail}</td>
                    <td className="num">{s.sFail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small muted">Averages count only the runs that succeeded.</p>
        </Panel>
      )}
    </>
  );
}

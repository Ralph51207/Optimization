import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../store/store';
import { useProblem } from '../store/useProblem';
import { findValidBracket, runBisection, runSecant, type FunctionBundle, type RunResult } from '../engine';
import Graph from '../graph/Graph';
import { bisectionPanels, secantPanels } from '../graph/overlays';
import FunctionInput from '../components/FunctionInput';
import Params from '../components/Params';
import Results from '../components/Results';
import IterationTable from '../components/IterationTable';
import PlaybackBar from '../components/PlaybackBar';
import Icon from '../components/Icon';
import { Panel, Toggle } from '../components/ui';
import { usePlayback } from '../lib/usePlayback';
import { useShortcuts } from '../lib/useShortcuts';
import { useMedia, useReducedMotion } from '../lib/useMedia';
import { narrate } from '../content/narrate';
import { findPreset } from '../content/presets';
import { short } from '../lib/format';

type Method = 'bisection' | 'secant';

export default function MethodScreen({ method }: { method: Method }) {
  const inputs = useStore((s) => s.inputs);
  const settings = useStore((s) => s.settings);
  const setSetting = useStore((s) => s.setSetting);
  const setInputs = useStore((s) => s.setInputs);
  const award = useStore((s) => s.award);
  const problem = useProblem();
  const reduced = useReducedMotion();
  const mobile = useMedia('(max-width: 900px)');
  const animate = settings.effects && !reduced;

  const [run, setRun] = useState<RunResult | null>(null);
  const [runSig, setRunSig] = useState('');
  const [runFb, setRunFb] = useState<FunctionBundle | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [fitNonce, setFitNonce] = useState(0);
  const [fitEpoch, setFitEpoch] = useState(0);
  const [inputsOpen, setInputsOpen] = useState(true);
  const [predictOn, setPredictOn] = useState(false);
  const [guessX, setGuessX] = useState<number | null>(null);
  const [guessIters, setGuessIters] = useState('');
  const [predictResult, setPredictResult] = useState<string | null>(null);
  const autoplay = useRef(false);
  const live = useRef(false);

  const pb = usePlayback(run?.iterations.length ?? 0, settings.speed, (s) => setSetting('speed', s));

  const sig = useMemo(
    () =>
      JSON.stringify([
        problem.exprText,
        inputs.a, inputs.b, inputs.tol, inputs.maxIter, inputs.goal,
        method === 'bisection' ? inputs.bisCriterion : [inputs.secCriterion, inputs.secMode, inputs.x0, inputs.x1],
      ]),
    [problem.exprText, inputs, method],
  );
  const stale = !!run && sig !== runSig;

  // Reset when switching method screens
  useEffect(() => {
    setRun(null);
    setRunSig('');
    setFormError(null);
    setPredictResult(null);
  }, [method]);

  const doRun = useCallback(
    (opts: { autoplay: boolean }) => {
      const e = problem.errors;
      const blocking =
        e.expr ??
        (method === 'bisection'
          ? e.a ?? e.b ?? e.interval ?? e.tol ?? e.maxIter
          : e.x0 ?? e.x1 ?? e.guesses ?? e.tol ?? e.maxIter);
      if (blocking || !problem.parsed.ok) {
        setFormError(blocking ?? 'Please fix the function first.');
        return;
      }
      setFormError(null);
      const fb = problem.parsed.bundle;
      const r: RunResult =
        method === 'bisection'
          ? runBisection(fb, { fnText: problem.exprText, a: problem.a, b: problem.b, tol: problem.tol, maxIter: problem.maxIter, criterion: inputs.bisCriterion, goal: inputs.goal })
          : runSecant(fb, {
              fnText: problem.exprText,
              x0: problem.x0,
              x1: problem.x1,
              tol: problem.tol,
              maxIter: problem.maxIter,
              criterion: inputs.secCriterion,
              goal: inputs.goal,
              mode: inputs.secMode,
              windowWidth: Number.isFinite(problem.b - problem.a) && problem.b > problem.a ? Math.max(problem.b - problem.a, Math.abs(problem.x1 - problem.x0)) : undefined,
            });
      autoplay.current = opts.autoplay && animate;
      if (opts.autoplay) setFitEpoch((n) => n + 1);
      setRun(r);
      setRunFb(fb);
      setRunSig(sig);
      award('first-run');
      const preset = findPreset(problem.exprText);
      if (preset?.trap && r.status !== 'CONVERGED') award('trap-spotter');

      // predictions
      const msgs: string[] = [];
      if (r.summary && guessX !== null) {
        msgs.push(`Your x* guess ${short(guessX, 5)} was ${short(Math.abs(guessX - r.summary.x), 4)} away from the answer ${short(r.summary.x, 6)}.`);
      }
      const gi = parseInt(guessIters, 10);
      if (Number.isFinite(gi) && r.status === 'CONVERGED') {
        const d = Math.abs(gi - r.iterations.length);
        msgs.push(`You predicted ${gi} iterations; it took ${r.iterations.length}. ${d <= 2 ? 'Within ±2: nice!' : `Off by ${d}.`}`);
        if (d <= 2) award('predictor');
      }
      setPredictResult(msgs.length ? msgs.join(' ') : null);
    },
    [problem, method, inputs, sig, animate, award, guessX, guessIters],
  );

  // after a new run: autoplay from step 0, or jump to the end
  useEffect(() => {
    if (!run) return;
    if (autoplay.current) {
      pb.reset();
      pb.play();
    } else pb.end();
  }, [run]); // eslint-disable-line react-hooks/exhaustive-deps

  // live re-run after dragging handles / clicking guesses (debounced)
  useEffect(() => {
    if (!live.current || !run) return;
    const t = setTimeout(() => {
      live.current = false;
      doRun({ autoplay: false });
    }, 140);
    return () => clearTimeout(t);
  }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps

  useShortcuts(pb, { onFit: () => setFitNonce((n) => n + 1), onRun: () => doRun({ autoplay: true }) });

  const fb = problem.parsed.ok ? problem.parsed.bundle : runFb;
  const graphRun = stale ? null : run;
  const aView = Number.isFinite(problem.a) ? problem.a : -5;
  const bView = Number.isFinite(problem.b) && problem.b > aView ? problem.b : aView + 10;
  const curveOpts = { showDf: settings.showDf, showD2f: settings.showD2f };

  const panels = useMemo(() => {
    if (!fb) return [];
    if (method === 'bisection') {
      const p = bisectionPanels(graphRun?.method === 'bisection' ? graphRun : null, fb, pb.step, aView, bView, curveOpts);
      if (predictOn && guessX !== null) p[0].overlays.push({ kind: 'vline', x: guessX, tone: 'paper', dashed: true, label: 'your guess' });
      return p;
    }
    const x0 = Number.isFinite(problem.x0) ? problem.x0 : aView;
    const x1 = Number.isFinite(problem.x1) ? problem.x1 : bView;
    const p = secantPanels(graphRun?.method === 'secant' ? graphRun : null, fb, pb.step, x0, x1, inputs.secMode, curveOpts);
    if (predictOn && guessX !== null) p[0].overlays.push({ kind: 'vline', x: guessX, tone: 'paper', dashed: true, label: 'your guess' });
    return p;
  }, [fb, graphRun, pb.step, aView, bView, method, problem.x0, problem.x1, inputs.secMode, settings.showDf, settings.showD2f, predictOn, guessX]); // eslint-disable-line react-hooks/exhaustive-deps

  const fitRange: [number, number] =
    method === 'secant' && Number.isFinite(problem.x0) && Number.isFinite(problem.x1)
      ? [Math.min(aView, problem.x0, problem.x1), Math.max(bView, problem.x0, problem.x1)]
      : [aView, bView];
  const fitKey = `${problem.exprText}|${method}|${inputs.secMode}|${fitEpoch}`;

  const onPick = (x: number, shift: boolean) => {
    const v = String(Number(x.toPrecision(5)));
    if (predictOn) {
      setGuessX(Number(v));
      return;
    }
    if (method === 'secant') {
      live.current = !!run;
      setInputs(shift ? { x1: v } : { x0: v });
    }
  };

  const fixBracket = () => {
    if (!fb) return;
    const w = bView - aView;
    const br = findValidBracket(fb.df, aView - w, bView + w, inputs.goal, (aView + bView) / 2);
    if (!br) {
      setFormError(`No ${inputs.goal === 'min' ? 'minimum' : 'maximum'} found between ${short(aView - w)} and ${short(bView + w)}. Try a different region.`);
      return;
    }
    live.current = true;
    award('bracketed');
    setInputs({ a: String(br[0]), b: String(br[1]) });
    setFitNonce((n) => n + 1);
  };

  const extra =
    run && run.status === 'INVALID_BRACKET' && !stale ? (
      <div className="helper">
        <p>
          <b>Why?</b> Bisection keeps the half where the slope changes sign. With f′(a) = {short(run.method === 'bisection' ? run.endpointDf[0] : NaN, 5)} and f′(b) ={' '}
          {short(run.method === 'bisection' ? run.endpointDf[1] : NaN, 5)}, there is no guaranteed {inputs.goal === 'min' ? 'minimum' : 'maximum'} inside.
        </p>
        <button type="button" className="btn btn-accent btn-sm" onClick={fixBracket}>
          <Icon name="wand" size={14} /> Find a valid bracket
        </button>
      </div>
    ) : null;

  const title = method === 'bisection' ? 'Bisection Method for Optimization' : 'Secant Method';
  const subtitle =
    method === 'bisection'
      ? 'Bisection on f′: halve the bracket toward the point where the slope changes sign.'
      : inputs.secMode === 'optimize'
        ? 'Secant on f′: follow straight lines through the last two slope values to where the slope is 0.'
        : 'Secant on f: follow straight lines through the last two function values to a root.';

  const dual = method === 'secant' && inputs.secMode === 'optimize';
  const graphH = mobile ? (dual ? 460 : 320) : dual ? 540 : 440;
  const summaryLine = fb
    ? `Graph of f(x) = ${problem.exprText} on [${short(aView)}, ${short(bView)}]${run?.summary ? `, ${run.method === 'secant' && run.mode === 'root' ? 'root' : inputs.goal === 'min' ? 'minimum' : 'maximum'} near x = ${short(run.summary.x, 5)}` : ''}.`
    : 'Graph unavailable until the function is valid.';

  return (
    <div className="screen">
      <header className="screen-head">
        <div>
          <p className="eyebrow">{method === 'bisection' ? 'Main method' : 'Additional method'}</p>
          <h1>{title}</h1>
          <p className="muted">{subtitle}</p>
        </div>
      </header>

      <div className="method-layout">
        <aside className="col-inputs">
          <Panel
            title="Inputs"
            id="inputs"
            actions={
              mobile ? (
                <button type="button" className="btn btn-sm btn-ghost" aria-expanded={inputsOpen} onClick={() => setInputsOpen((o) => !o)}>
                  {inputsOpen ? 'Hide' : 'Show'}
                </button>
              ) : undefined
            }
          >
            {(inputsOpen || !mobile) && (
              <>
                <FunctionInput />
                <div className="divider" />
                <Params method={method} />
              </>
            )}
            <div className="run-bar">
              {formError && (
                <p className="msg error" role="alert">
                  <Icon name="alert" size={13} /> {formError}
                </p>
              )}
              <button type="button" className="btn btn-accent btn-lg btn-block" onClick={() => doRun({ autoplay: true })}>
                <Icon name="play" size={16} /> START
              </button>
              <p className="muted small center">Enter in any field also runs</p>
            </div>
          </Panel>
        </aside>

        <div className="col-main">
          <Panel
            title="Graph"
            id="graph"
            actions={
              <div className="legend">
                <span className={`legend-item ${method === 'bisection' ? 'accent' : 'paper'}`}>
                  <span className={`legend-mark ${method === 'bisection' ? 'square' : 'diamond dashed'}`} aria-hidden />
                  {method === 'bisection' ? 'Bisection' : 'Secant'}
                </span>
              </div>
            }
          >
            {fb ? (
              <Graph
                panels={panels}
                fitRange={fitRange}
                fitKey={fitKey}
                fitNonce={fitNonce}
                height={graphH}
                ariaLabel={summaryLine}
                handles={
                  method === 'bisection'
                    ? {
                        a: aView,
                        b: bView,
                        onChange: (a, b) => {
                          live.current = !!run;
                          setInputs({ a: String(a), b: String(b) });
                        },
                      }
                    : undefined
                }
                onPick={method === 'secant' || predictOn ? onPick : undefined}
                pickHint={
                  predictOn
                    ? 'Predict mode: click where you think x* is'
                    : method === 'secant'
                      ? 'Click to set x₀ · Shift+click to set x₁'
                      : 'Drag the a / b handles to change the bracket'
                }
              />
            ) : (
              <div className="graph-empty">Fix the function to see its graph.</div>
            )}
            <p className="sr-only">{summaryLine}</p>
            <PlaybackBar pb={pb} />
            {stale && (
              <p className="msg hint stale">
                <Icon name="info" size={13} /> Inputs changed. Press START to update the run.
              </p>
            )}
            <div className="narrator-row">
              <Toggle checked={settings.narrator} onChange={(v) => setSetting('narrator', v)} label="What just happened?" />
              <Toggle checked={predictOn} onChange={setPredictOn} label="Predict mode" />
            </div>
            {settings.narrator && (
              <div className="narrator" aria-live="polite">
                <span className="narrator-step">{pb.step === 0 ? 'Setup' : `Step ${pb.step}`}</span>
                <p>{narrate(graphRun && graphRun.method === method ? (graphRun as never) : null, pb.step)}</p>
              </div>
            )}
            {predictOn && (
              <div className="predict">
                <p className="small">
                  Click the graph to guess where x* is{guessX !== null ? ` (current guess: ${short(guessX, 5)})` : ''}, and optionally predict the iteration count. Then press START.
                </p>
                <label className="inline-field">
                  Iterations guess
                  <input value={guessIters} inputMode="numeric" onChange={(e) => setGuessIters(e.target.value)} data-run="off" />
                </label>
                {predictResult && <p className="predict-result">{predictResult}</p>}
              </div>
            )}
          </Panel>

          <div className="results-split">
            <Panel title="Results" id="results" className="results-panel">
              <Results run={run} decimals={settings.decimals} sci={settings.sci} extra={extra} />
            </Panel>
            <Panel title="Iteration table" id="table" className="table-panel">
              <IterationTable
                run={run}
                step={pb.step}
                onStep={pb.setStep}
                decimals={settings.decimals}
                sci={settings.sci}
                filename={`${method}-iterations`}
              />
            </Panel>
          </div>
        </div>
      </div>
    </div>
  );
}

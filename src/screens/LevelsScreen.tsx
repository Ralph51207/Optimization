import { useMemo, useState } from 'react';
import { LEVELS, STAR_RULES, TIERS, type Level } from '../content/levels';
import { BADGES } from '../content/badges';
import { useStore } from '../store/store';
import { parseCached } from '../lib/parseCache';
import { parseNum } from '../lib/numbers';
import { runBisection, runSecant, type RunResult } from '../engine';
import Graph from '../graph/Graph';
import { bisectionPanels, secantPanels } from '../graph/overlays';
import Results from '../components/Results';
import Icon from '../components/Icon';
import { Field, Panel } from '../components/ui';
import { short } from '../lib/format';

function Stars({ n }: { n: number }) {
  return (
    <span className="stars" role="img" aria-label={`${n} of 3 stars`}>
      {[0, 1, 2].map((i) => (
        <Icon key={i} name="star" size={15} className={i < n ? 'on' : 'off'} />
      ))}
    </span>
  );
}

export default function LevelsScreen({ sub }: { sub: string }) {
  const level = LEVELS.find((l) => l.id === sub);
  return level ? <LevelPlay level={level} key={level.id} /> : <LevelList />;
}

function LevelList() {
  const stars = useStore((s) => s.stars);
  const badges = useStore((s) => s.badges);
  const reset = useStore((s) => s.resetProgress);
  const total = Object.values(stars).reduce((a, b) => a + b, 0);
  return (
    <div className="page">
      <header className="page-head">
        <h1>Levels</h1>
        <p className="lead">
          Each level gives you a function and a goal. You have {total} of {LEVELS.length * 3} stars.
        </p>
      </header>

      <section className="section">
        <h2>How to earn stars</h2>
        <ul className="plain-list">
          {STAR_RULES.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </section>

      {TIERS.map((tier) => (
        <section key={tier} className="section">
          <h2>{tier}</h2>
          <ul className="row-list">
            {LEVELS.filter((l) => l.tier === tier).map((l) => (
              <li key={l.id} className="row">
                <div className="row-main">
                  <a href={`#/levels/${l.id}`} className="row-title">
                    {l.title}
                  </a>
                  <p className="small">{l.objective}</p>
                  <p className="small muted">
                    {l.method === 'bisection' ? 'Bisection' : 'Secant'} on <span className="mono">f(x) = {l.expr}</span>. Par is {l.par} iterations.
                  </p>
                </div>
                <Stars n={stars[l.id] ?? 0} />
              </li>
            ))}
          </ul>
        </section>
      ))}

      <section className="section">
        <h2>Badges</h2>
        <ul className="row-list">
          {BADGES.map((b) => {
            const has = badges.includes(b.id);
            return (
              <li key={b.id} className={`row ${has ? '' : 'locked'}`}>
                <div className="row-main">
                  <span className="row-title">{b.name}</span>
                  <p className="small muted">{b.description}</p>
                </div>
                <span className="small">{has ? 'Earned' : 'Not earned yet'}</span>
              </li>
            );
          })}
        </ul>
        <p>
          <button
            type="button"
            className="link-btn"
            onClick={() => {
              if (window.confirm('Reset all stars and badges?')) reset();
            }}
          >
            Reset my stars and badges
          </button>
        </p>
      </section>
    </div>
  );
}

function LevelPlay({ level }: { level: Level }) {
  const setStars = useStore((s) => s.setStars);
  const award = useStore((s) => s.award);
  const best = useStore((s) => s.stars[level.id] ?? 0);
  const decimals = useStore((s) => s.settings.decimals);
  const [p, setP] = useState(String(level.start[0]));
  const [q, setQ] = useState(String(level.start[1]));
  const [tol, setTol] = useState(String(level.tolMax));
  const [pred, setPred] = useState('');
  const [run, setRun] = useState<RunResult | null>(null);
  const [result, setResult] = useState<{ stars: number; lines: string[] } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const parsed = parseCached(level.expr);
  const fb = parsed.ok ? parsed.bundle : null;

  const go = () => {
    if (!fb) return;
    const a = parseNum(p);
    const b = parseNum(q);
    const t = parseNum(tol);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return setErr('Enter two numbers.');
    if (level.method === 'bisection' && a >= b) return setErr('The left endpoint must be smaller than the right endpoint.');
    if (level.method === 'secant' && a === b) return setErr('x₀ and x₁ must be different.');
    if (!Number.isFinite(t) || t <= 0) return setErr('The tolerance must be a positive number.');
    if (t > level.tolMax * (1 + 1e-12)) return setErr(`This level needs a tolerance of ${level.tolMax} or smaller.`);
    setErr(null);
    const r: RunResult =
      level.method === 'bisection'
        ? runBisection(fb, { fnText: level.expr, a, b, tol: t, maxIter: 200, criterion: 'halfwidth', goal: 'min' })
        : runSecant(fb, { fnText: level.expr, x0: a, x1: b, tol: t, maxIter: 200, criterion: 'step', goal: 'min', mode: 'optimize' });
    setRun(r);
    const lines: string[] = [];
    let stars = 0;
    const solved = r.status === 'CONVERGED' && !!r.summary && Math.abs(r.summary.x - level.target) <= Math.max(level.tolMax * 5, 1e-7);
    if (solved) {
      stars = 1;
      lines.push(`You solved it: x* ≈ ${short(r.summary!.x, 8)}, and the target is ${short(level.target, 8)}.`);
      if (r.iterations.length <= level.par) {
        stars++;
        lines.push(`It took ${r.iterations.length} iterations, which is within par (${level.par}).`);
      } else lines.push(`It took ${r.iterations.length} iterations, and par is ${level.par}. ${level.hint}`);
      const g = parseInt(pred, 10);
      if (Number.isFinite(g)) {
        if (Math.abs(g - r.iterations.length) <= 2) {
          stars++;
          award('predictor');
          lines.push(`Your prediction of ${g} was within 2.`);
        } else lines.push(`Your prediction of ${g} was off by ${Math.abs(g - r.iterations.length)}.`);
      } else lines.push('Enter a prediction before you run to earn the third star.');
      setStars(level.id, stars);
    } else {
      lines.push(r.status === 'CONVERGED' ? `The method converged to x* ≈ ${short(r.summary!.x, 6)}, but that is not the target.` : r.message);
      lines.push(level.hint);
      if (level.tier === 'Traps') award('trap-spotter');
    }
    setResult({ stars, lines });
  };

  const a = parseNum(p);
  const b = parseNum(q);
  const viewA = Number.isFinite(a) && Number.isFinite(b) ? Math.min(a, b) : level.start[0];
  const viewB = Number.isFinite(a) && Number.isFinite(b) && a !== b ? Math.max(a, b) : level.start[1];
  const panels = useMemo(() => {
    if (!fb) return [];
    const opts = { showDf: false, showD2f: false };
    if (level.method === 'bisection') return bisectionPanels(run?.method === 'bisection' ? run : null, fb, run?.iterations.length ?? 0, viewA, viewB, opts);
    return secantPanels(run?.method === 'secant' ? run : null, fb, run?.iterations.length ?? 0, Number.isFinite(a) ? a : level.start[0], Number.isFinite(b) ? b : level.start[1], 'optimize', opts);
  }, [fb, run, viewA, viewB, a, b, level]);

  return (
    <div className="page">
      <header className="page-head">
        <p>
          <a href="#/levels">
            All levels
          </a>
        </p>
        <h1>{level.title}</h1>
        <p className="lead">{level.objective}</p>
        <p className="small muted">
          Your best: {best} of 3 stars. Par is {level.par} iterations.
        </p>
      </header>

      <form
        className="section"
        onSubmit={(e) => {
          e.preventDefault();
          go();
        }}
      >
        <p>
          {level.method === 'bisection' ? 'Bisection' : 'Secant'} on <span className="mono">f(x) = {level.expr}</span>
        </p>
        <div className="grid-4">
          <Field label={level.method === 'bisection' ? 'Left endpoint a' : 'First guess x₀'} value={p} onChange={setP} />
          <Field label={level.method === 'bisection' ? 'Right endpoint b' : 'Second guess x₁'} value={q} onChange={setQ} />
          <Field label={`Tolerance (at most ${level.tolMax})`} value={tol} onChange={setTol} />
          <Field label="Iterations you expect" value={pred} onChange={setPred} inputMode="numeric" />
        </div>
        <div className="run-row">
          <button type="submit" className="btn btn-primary">
            Run
          </button>
          {err && (
            <p className="msg error" role="alert">
              {err}
            </p>
          )}
        </div>
      </form>

      {result && (
        <section className="section level-result" role="status" aria-live="polite">
          <h2>You earned {result.stars} of 3 stars.</h2>
          {result.lines.map((l) => (
            <p key={l}>{l}</p>
          ))}
        </section>
      )}

      <Panel title="Graph" id="lv-graph">
        {fb && (
          <Graph
            panels={panels}
            fitRange={[viewA, viewB]}
            fitKey={`${level.id}|${run ? run.iterations.length : 0}`}
            height={level.method === 'secant' ? 440 : 360}
            ariaLabel={`Graph of f(x) = ${level.expr}`}
          />
        )}
      </Panel>
      <Panel title="Result" id="lv-res">
        <Results run={run} decimals={decimals} sci={false} />
      </Panel>
    </div>
  );
}

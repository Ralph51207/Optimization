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
import { navigate } from '../lib/useRoute';
import { short } from '../lib/format';

function Stars({ n, size = 16 }: { n: number; size?: number }) {
  return (
    <span className="stars" aria-label={`${n} of 3 stars`}>
      {[0, 1, 2].map((i) => (
        <Icon key={i} name="star" size={size} className={i < n ? 'on' : 'off'} />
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
    <div className="screen">
      <header className="screen-head">
        <div>
          <p className="eyebrow">Practice</p>
          <h1>Levels</h1>
          <p className="muted">Short challenges that build intuition. Free-play modes are always open.</p>
        </div>
        <div className="hud">
          <Icon name="star" size={18} className="on" />
          <b>{total}</b>
          <span className="muted">/ {LEVELS.length * 3}</span>
        </div>
      </header>

      <div className="rules">
        {STAR_RULES.map((r) => (
          <span key={r} className="chip chip-ghost">
            {r}
          </span>
        ))}
      </div>

      {TIERS.map((tier) => (
        <section key={tier} className="tier">
          <h2 className="tier-title">{tier}</h2>
          <div className="level-grid">
            {LEVELS.filter((l) => l.tier === tier).map((l) => (
              <button key={l.id} type="button" className="level-card" onClick={() => navigate('levels', l.id)}>
                <div className="level-top">
                  <span className={`method-tag ${l.method}`}>{l.method === 'bisection' ? 'Bisection' : 'Secant'}</span>
                  <Stars n={stars[l.id] ?? 0} size={14} />
                </div>
                <h3>{l.title}</h3>
                <p className="mono small">f(x) = {l.expr}</p>
                <p className="small muted">{l.objective}</p>
                <span className="level-meta">
                  par {l.par} · tol ≤ {l.tolMax.toExponential(0)}
                </span>
              </button>
            ))}
          </div>
        </section>
      ))}

      <Panel title="Badges" id="badges">
        <div className="badge-grid">
          {BADGES.map((b) => {
            const has = badges.includes(b.id);
            return (
              <div key={b.id} className={`badge ${has ? 'has' : ''}`}>
                <span className="badge-icon">
                  <Icon name={has ? 'star' : 'lock'} size={18} />
                </span>
                <div>
                  <b>{b.name}</b>
                  <p className="small muted">{b.description}</p>
                </div>
              </div>
            );
          })}
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => {
            if (window.confirm('Reset all stars and badges?')) reset();
          }}
        >
          Reset progress
        </button>
      </Panel>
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
    if (level.method === 'bisection' && a >= b) return setErr('Left endpoint must be smaller than right endpoint.');
    if (level.method === 'secant' && a === b) return setErr('x₀ and x₁ must be different.');
    if (!Number.isFinite(t) || t <= 0) return setErr('Tolerance must be a positive number.');
    if (t > level.tolMax * (1 + 1e-12)) return setErr(`This level needs tolerance ≤ ${level.tolMax}.`);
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
      lines.push(`Solved: x* ≈ ${short(r.summary!.x, 8)} (target ${short(level.target, 8)}).`);
      if (r.iterations.length <= level.par) {
        stars++;
        lines.push(`Efficient: ${r.iterations.length} iterations ≤ par ${level.par}.`);
      } else lines.push(`${r.iterations.length} iterations: par is ${level.par}. ${level.hint}`);
      const g = parseInt(pred, 10);
      if (Number.isFinite(g)) {
        if (Math.abs(g - r.iterations.length) <= 2) {
          stars++;
          award('predictor');
          lines.push(`Prediction ${g} was within ±2.`);
        } else lines.push(`Prediction ${g} was off by ${Math.abs(g - r.iterations.length)}.`);
      } else lines.push('Tip: enter a prediction before running for the third star.');
      setStars(level.id, stars);
    } else {
      lines.push(r.status === 'CONVERGED' ? `Converged to x* ≈ ${short(r.summary!.x, 6)}, but that is not the target.` : r.message);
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
    <div className="screen">
      <header className="screen-head">
        <div>
          <button type="button" className="link-btn back" onClick={() => navigate('levels')}>
            ← All levels
          </button>
          <p className="eyebrow">
            {level.tier} · {level.method === 'bisection' ? 'Bisection' : 'Secant'}
          </p>
          <h1>{level.title}</h1>
          <p className="muted">{level.objective}</p>
        </div>
        <div className="hud">
          <span className="muted small">Best</span>
          <Stars n={best} />
        </div>
      </header>
      <div className="method-layout">
        <aside className="col-inputs">
          <Panel title="Your move" id="lv-in">
            <p className="mono">f(x) = {level.expr}</p>
            <div className="grid-2">
              <Field label={level.method === 'bisection' ? 'a' : 'x₀'} value={p} onChange={setP} />
              <Field label={level.method === 'bisection' ? 'b' : 'x₁'} value={q} onChange={setQ} />
            </div>
            <Field label={`Tolerance (≤ ${level.tolMax})`} value={tol} onChange={setTol} />
            <Field label="Predict iterations (optional)" value={pred} onChange={setPred} inputMode="numeric" />
            {err && (
              <p className="msg error" role="alert">
                <Icon name="alert" size={13} /> {err}
              </p>
            )}
            <button type="button" className="btn btn-accent btn-lg btn-block" onClick={go}>
              <Icon name="play" size={16} /> RUN
            </button>
            <ul className="rule-list small muted">
              {STAR_RULES.map((r) => (
                <li key={r}>{r}</li>
              ))}
              <li>Par for this level: {level.par} iterations</li>
            </ul>
          </Panel>
        </aside>
        <div className="col-main">
          {result && (
            <div className={`level-result ${result.stars ? 'win' : ''}`} role="status" aria-live="polite">
              <Stars n={result.stars} size={22} />
              <div>
                {result.lines.map((l) => (
                  <p key={l}>{l}</p>
                ))}
              </div>
            </div>
          )}
          <Panel title="Graph" id="lv-graph">
            {fb && (
              <Graph
                panels={panels}
                fitRange={[viewA, viewB]}
                fitKey={`${level.id}|${run ? run.iterations.length : 0}`}
                height={level.method === 'secant' ? 460 : 380}
                ariaLabel={`Graph of f(x) = ${level.expr}`}
              />
            )}
          </Panel>
          <Panel title="Results" id="lv-res">
            <Results run={run} decimals={decimals} sci={false} />
          </Panel>
        </div>
      </div>
    </div>
  );
}

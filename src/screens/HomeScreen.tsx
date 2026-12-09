import { useState } from 'react';
import { PRESETS } from '../content/presets';
import { useStore } from '../store/store';
import { navigate, type Route } from '../lib/useRoute';
import Icon from '../components/Icon';

const MODES: { route: Route; title: string; text: string; tag: string; action: string; art: 'bracket' | 'secant' | 'versus' | 'levels' }[] = [
  { route: 'bisection', title: 'Bisection', text: 'Cut the bracket in half. Keep the side where the slope changes sign.', tag: 'Main method', action: 'Explore Bisection', art: 'bracket' },
  { route: 'secant', title: 'Secant', text: 'Connect two slope estimates. Follow the line to a new guess.', tag: 'Additional method', action: 'Explore Secant', art: 'secant' },
  { route: 'versus', title: 'Versus', text: 'Same function, side by side. Compare every step and result.', tag: 'Compare', action: 'Compare methods', art: 'versus' },
  { route: 'levels', title: 'Levels', text: 'Eight challenges. Earn stars by choosing the right starting points.', tag: 'Practice', action: 'View levels', art: 'levels' },
];

const CURVE_PATHS: Record<string, string> = {
  parabola: 'M12 25 C48 25 62 126 100 126 S152 25 188 25',
  quartic: 'M12 35 C38 35 42 110 67 110 S91 75 110 75 S143 124 157 105 S174 30 188 23',
  cos: 'M12 55 C31 55 38 116 60 116 S83 36 105 36 S133 119 153 119 S176 52 188 52',
  wiggle: 'M12 38 C24 68 32 116 48 116 S60 54 77 54 S91 105 108 105 S128 31 144 31 S162 86 177 86 S184 69 188 69',
};

const CURVE_LABELS: Record<string, string> = {
  parabola: 'PARABOLA',
  quartic: 'QUARTIC',
  cos: 'COSINE',
  wiggle: 'WIGGLE',
};

function ModeArtwork({ art }: { art: (typeof MODES)[number]['art'] }) {
  if (art === 'levels') {
    return (
      <svg viewBox="0 0 520 230" className="mode-svg" aria-hidden="true">
        <path className="art-path" d="M70 168 175 110 280 148 390 67 458 38" />
        <path className="art-path art-path-muted" d="M70 168 175 110 280 148 390 67 458 38" strokeDasharray="3 8" />
        <g className="art-pixel">
          <rect x="60" y="158" width="20" height="20" />
          <rect x="165" y="100" width="20" height="20" />
          <rect x="270" y="138" width="20" height="20" />
          <rect x="380" y="57" width="20" height="20" />
        </g>
        <path className="art-star" d="m458 18 6 13 14 2-10 10 2 14-12-7-12 7 2-14-10-10 14-2z" />
        <text className="art-label" x="48" y="210">START</text>
        <text className="art-label" x="419" y="91">GOAL</text>
      </svg>
    );
  }

  if (art === 'versus') {
    return (
      <svg viewBox="0 0 520 230" className="mode-svg" aria-hidden="true">
        <path className="art-grid" d="M35 42H485M35 92H485M35 142H485M35 192H485M85 28V200M185 28V200M285 28V200M385 28V200M485 28V200" />
        <path className="art-axis" d="M35 168H485" />
        <path className="art-curve" d="M45 42 C114 42 151 176 266 176 S412 42 475 42" />
        <path className="art-path art-path-muted" d="M45 125 162 89 266 176 378 78 475 47" />
        <rect className="art-pixel" x="257" y="167" width="18" height="18" />
        <path className="art-tag" d="M56 202h120" />
        <path className="art-tag art-tag-light" d="M340 202h120" />
        <text className="art-label" x="56" y="222">BISECTION</text>
        <text className="art-label art-label-light" x="340" y="222">SECANT</text>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 520 230" className="mode-svg" aria-hidden="true">
      <path className="art-grid" d="M35 42H485M35 92H485M35 142H485M35 192H485M85 28V200M185 28V200M285 28V200M385 28V200M485 28V200" />
      <path className="art-axis" d="M35 168H485M80 28V200" />
      {art === 'bracket' ? (
        <>
          <path className="art-curve" d="M46 42 C121 42 161 173 260 173 S402 42 476 42" />
          <path className="art-bracket" d="M92 154V184M428 154V184M260 146V194" />
          <path className="art-bracket-top" d="M92 160H428M92 154H260M260 148H428" />
          <rect className="art-pixel" x="251" y="164" width="18" height="18" />
          <text className="art-label" x="84" y="207">a</text>
          <text className="art-label" x="252" y="207">mid</text>
          <text className="art-label" x="424" y="207">b</text>
        </>
      ) : (
        <>
          <path className="art-curve" d="M46 42 C121 42 161 173 260 173 S402 42 476 42" />
          <path className="art-path art-path-muted" d="M105 118 306 88M306 88 430 131" />
          <rect className="art-pixel art-pixel-light" x="97" y="110" width="16" height="16" />
          <rect className="art-pixel" x="298" y="80" width="16" height="16" />
          <rect className="art-pixel art-pixel-light" x="422" y="123" width="16" height="16" />
          <path className="art-bracket" d="M306 88V188" />
          <text className="art-label" x="80" y="207">x₀</text>
          <text className="art-label" x="291" y="207">x₁</text>
          <text className="art-label" x="414" y="207">x₂</text>
        </>
      )}
    </svg>
  );
}

const DEMOS = [
  { id: 'parabola', label: 'PARABOLA', point: 'x* = 2', x: 160, y: 162, path: 'M 20 34 C 72 34 95 162 160 162 S 248 34 300 34' },
  { id: 'cos', label: 'COSINE', point: 'x* = π', x: 110, y: 145, path: 'M 20 48 C 58 48 72 145 110 145 S 160 44 198 44 S 256 146 300 146' },
  { id: 'wiggle', label: 'WIGGLE', point: 'x* ≈ −1.3', x: 82, y: 150, path: 'M 20 45 C 44 88 54 150 82 150 S 106 75 132 75 S 155 139 185 139 S 218 46 244 46 S 274 116 300 116' },
];

export default function HomeScreen() {
  const loadPreset = useStore((s) => s.loadPreset);
  const [demoId, setDemoId] = useState(DEMOS[0].id);
  const quick = PRESETS.filter((p) => ['parabola', 'cos', 'quartic', 'wiggle'].includes(p.id));
  const demo = DEMOS.find((item) => item.id === demoId) ?? DEMOS[0];
  const demoPreset = PRESETS.find((preset) => preset.id === demo.id) ?? PRESETS[0];

  return (
    <div className="screen home">
      <section className="hero">
        <div className="hero-text">
          <p className="eyebrow hero-kicker"><span className="pixel-mark" aria-hidden="true" /> CCS 239 <span className="kicker-divider">/</span> OPTIMIZATION LAB</p>
          <h1>Find the <span className="accent-text">bottom.</span></h1>
          <p className="lead">Watch a curve get solved, one move at a time.</p>
          <div className="hero-cta">
            <button
              type="button"
              className="btn btn-accent btn-lg"
              onClick={() => {
                loadPreset(demoPreset);
                navigate('bisection');
              }}
            >
              <Icon name="play" size={16} /> Run this curve
            </button>
            <button type="button" className="btn btn-lg" onClick={() => navigate('versus')}>
              Enter versus
            </button>
          </div>
          <div className="hero-stats" aria-label="App highlights">
            <span><b>2</b> METHODS</span>
            <i aria-hidden="true" />
            <span><b>8</b> LEVELS</span>
            <i aria-hidden="true" />
            <span><b>∞</b> CURVES</span>
          </div>
        </div>

        <div className="hero-art">
          <div className="graph-window">
            <div className="graph-topline">
              <span><span className="live-dot" /> LIVE GRAPH</span>
              <span className="mono">f(x)</span>
            </div>
            <svg className="hero-graph" viewBox="0 0 320 190" role="img" aria-label={`Interactive ${demo.label.toLowerCase()} function preview`}>
              <defs>
                <pattern id="graph-grid" width="20" height="20" patternUnits="userSpaceOnUse">
                  <path d="M20 0H0V20" fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth="1" />
                </pattern>
                <pattern id="pixel-dots" width="8" height="8" patternUnits="userSpaceOnUse">
                  <rect x="1" y="1" width="2" height="2" fill="rgba(52,211,153,0.2)" />
                </pattern>
              </defs>
              <rect width="320" height="190" fill="url(#graph-grid)" />
              <rect width="320" height="190" fill="url(#pixel-dots)" />
              <path d={`M0 96H320M${demo.x} 0V190`} stroke="rgba(255,255,255,0.2)" strokeWidth="1" strokeDasharray="3 5" />
              <path className="graph-ghost graph-ghost-one" d="M20 26C85 40 95 130 160 156S244 42 300 28" />
              <path className="graph-ghost graph-ghost-two" d="M20 158C66 158 82 46 126 46S180 140 222 140 275 54 300 54" />
              <path className="graph-curve" d={demo.path} />
              <path className="graph-drop" d={`M${demo.x} ${demo.y}V178`} />
              <rect className="graph-pixel" x={demo.x - 5} y={demo.y - 5} width="10" height="10" />
              <rect className="graph-target" x={demo.x - 9} y="174" width="18" height="4" />
              <text className="graph-label" x={demo.x + 11} y="180">{demo.point}</text>
            </svg>
            <div className="graph-controls" role="group" aria-label="Choose a function to preview">
              {DEMOS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`graph-pick${demo.id === item.id ? ' active' : ''}`}
                  onClick={() => setDemoId(item.id)}
                  aria-pressed={demo.id === item.id}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="graph-foot mono">
              <span>{demoPreset.expr}</span>
              <span className="graph-range">[ {demoPreset.a}, {demoPreset.b} ]</span>
            </div>
          </div>
          <span className="art-stamp" aria-hidden="true">OPT<br />// GRAPH</span>
        </div>
      </section>

      <section className="mode-grid" aria-label="Explore OptiQuest">
        {MODES.map((m) => (
          <button
            key={m.route}
            type="button"
            className="mode-card"
            onClick={() => navigate(m.route)}
            aria-label={`${m.action}. ${m.text}`}
          >
            <span className="mode-copy">
              <span className="eyebrow">{m.tag}</span>
              <span className="mode-title" role="heading" aria-level={2}>{m.title}</span>
              <span className="mode-description">{m.text}</span>
              <span className="mode-go">{m.action} <Icon name="chevron" size={14} /></span>
            </span>
            <span className={`mode-art mode-art-${m.art}`}>
              <ModeArtwork art={m.art} />
            </span>
          </button>
        ))}
      </section>

      <section className="quick">
        <div className="quick-heading">
          <h2 className="section-title">Pick a curve</h2>
          <span className="eyebrow">QUICK START <span aria-hidden="true">↘</span></span>
        </div>
        <div className="quick-row">
          {quick.map((p) => (
            <button
              key={p.id}
              type="button"
              className="quick-card"
              onClick={() => {
                loadPreset(p);
                navigate('bisection');
              }}
            >
              <span className={`curve-visual curve-visual-${p.id}`} aria-hidden="true">
                <svg viewBox="0 0 200 150" preserveAspectRatio="none">
                  <path className="curve-grid" d="M0 25H200M0 75H200M0 125H200M50 0V150M100 0V150M150 0V150" />
                  <path className="curve-axis" d="M0 112H200" />
                  <path className="curve-line" d={CURVE_PATHS[p.id] ?? CURVE_PATHS.parabola} />
                  <rect
                    className="curve-pixel"
                    x={p.id === 'cos' ? 149 : p.id === 'wiggle' ? 44 : p.id === 'quartic' ? 150 : 96}
                    y={p.id === 'quartic' ? 116 : p.id === 'parabola' ? 121 : 111}
                    width="8"
                    height="8"
                  />
                </svg>
                <span className="curve-visual-index mono">f(x) / {CURVE_LABELS[p.id] ?? 'CURVE'}</span>
              </span>
              <span className="curve-copy">
                <span className="eyebrow">EXAMPLE <span aria-hidden="true">/</span> {p.category}</span>
                <span className="curve-expression mono">{p.expr}</span>
                <span className="quick-interval mono">INTERVAL&nbsp; [ {p.a}, {p.b} ] <Icon name="chevron" size={14} /></span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <div className="home-endline"><span>OPTIMIZATION THEORY</span><span>CCS 239 · GROUP 8</span></div>
    </div>
  );
}

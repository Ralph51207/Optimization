import { PRESETS } from '../content/presets';
import { useStore } from '../store/store';
import { navigate, type Route } from '../lib/useRoute';
import Icon from '../components/Icon';

const MODES: { route: Route; title: string; text: string; tag: string }[] = [
  { route: 'bisection', title: 'Bisection', text: 'Halve a bracket on f′ until the minimizer is trapped. Slow, steady, guaranteed.', tag: 'Main method' },
  { route: 'secant', title: 'Secant', text: 'Follow secant lines to where the slope is zero, or to a root of f. Fast, but risky.', tag: 'Additional method' },
  { route: 'versus', title: 'Versus', text: 'Run both on the same function. Scoreboard, shared graph, and a convergence chart.', tag: 'Compare' },
  { route: 'levels', title: 'Levels', text: 'Bite-sized challenges with stars and badges.', tag: 'Practice' },
];

export default function HomeScreen() {
  const loadPreset = useStore((s) => s.loadPreset);
  const quick = PRESETS.filter((p) => ['parabola', 'cos', 'quartic', 'wiggle', 'abs'].includes(p.id));
  return (
    <div className="screen home">
      <section className="hero">
        <div className="hero-text">
          <p className="eyebrow">CCS 239 · Optimization Theory and Application</p>
          <h1>
            Watch numerical methods <span className="accent-text">find the minimum</span>, one step at a time.
          </h1>
          <p className="lead">
            Type any function of x, set an interval and a tolerance, and see Bisection and Secant work, with an interactive graph, the full iteration table, and a
            head-to-head comparison.
          </p>
          <div className="hero-cta">
            <button type="button" className="btn btn-accent btn-lg" onClick={() => navigate('bisection')}>
              <Icon name="play" size={16} /> Start with Bisection
            </button>
            <button type="button" className="btn btn-lg" onClick={() => navigate('versus')}>
              Compare both methods
            </button>
          </div>
        </div>
        <div className="hero-art" aria-hidden>
          <svg viewBox="0 0 320 220" width="100%">
            <defs>
              <pattern id="g" width="20" height="20" patternUnits="userSpaceOnUse">
                <path d="M20 0H0V20" fill="none" stroke="rgba(255,255,255,0.06)" />
              </pattern>
            </defs>
            <rect width="320" height="220" rx="16" fill="url(#g)" />
            <rect x="40" y="0" width="240" height="220" fill="rgba(52,211,153,0.06)" />
            <rect x="100" y="0" width="120" height="220" fill="rgba(52,211,153,0.08)" />
            <rect x="130" y="0" width="60" height="220" fill="rgba(52,211,153,0.1)" />
            <path d="M20 30 Q160 330 300 30" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
            <g fill="#34d399">
              <rect x="215" y="148.5" width="9" height="9" />
              <rect x="125" y="168.5" width="9" height="9" />
              <rect x="171" y="173.5" width="9" height="9" />
            </g>
            <circle cx="160" cy="180" r="6" fill="#34d399" />
            <path d="M160 180V140" stroke="#34d399" strokeWidth="2" />
            <rect x="160" y="132" width="44" height="16" rx="3" fill="#34d399" />
            <text x="166" y="144" fontSize="10" fontFamily="JetBrains Mono, monospace" fill="#04201a" fontWeight="700">
              x*
            </text>
          </svg>
        </div>
      </section>

      <section className="mode-grid">
        {MODES.map((m) => (
          <button key={m.route} type="button" className="mode-card" onClick={() => navigate(m.route)}>
            <span className="eyebrow">{m.tag}</span>
            <h2>{m.title}</h2>
            <p>{m.text}</p>
            <span className="mode-go">
              Open <Icon name="chevron" size={14} />
            </span>
          </button>
        ))}
      </section>

      <section className="quick">
        <h2 className="section-title">Quick start</h2>
        <p className="muted">Load an example and jump straight into Bisection.</p>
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
              <span className="mono">{p.expr}</span>
              <span className="small muted">
                [{p.a}, {p.b}] · {p.category}
                {p.trap ? ' · trap' : ''}
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="group">
        <p className="small muted">
          Group 8: Capayan, Quinjie Benedict E. · Chua, Ralph Martin D. · Diana, Gabriel M. · Libuna, Donjie C.
        </p>
      </section>
    </div>
  );
}

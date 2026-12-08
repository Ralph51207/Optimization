import type { Playback } from '../lib/usePlayback';
import Icon from './Icon';

const SPEEDS = [0.5, 1, 2, 4];

export default function PlaybackBar({ pb }: { pb: Playback }) {
  const disabled = pb.total === 0;
  return (
    <div className="playback" role="group" aria-label="Playback controls">
      <div className="pb-buttons">
        <button type="button" className="pb-btn" onClick={pb.reset} disabled={disabled} aria-label="Reset to start" title="Reset (R / Home)">
          <Icon name="first" />
        </button>
        <button type="button" className="pb-btn" onClick={pb.back} disabled={disabled || pb.step === 0} aria-label="Step back" title="Step back (←)">
          <Icon name="back" />
        </button>
        <button type="button" className="pb-btn pb-main" onClick={pb.toggle} disabled={disabled} aria-label={pb.playing ? 'Pause' : 'Play'} title="Play / Pause (Space)">
          <Icon name={pb.playing ? 'pause' : 'play'} size={18} />
        </button>
        <button type="button" className="pb-btn" onClick={pb.forward} disabled={disabled || pb.step >= pb.total} aria-label="Step forward" title="Step forward (→)">
          <Icon name="fwd" />
        </button>
        <button type="button" className="pb-btn" onClick={pb.end} disabled={disabled} aria-label="Jump to end" title="Jump to end (End)">
          <Icon name="last" />
        </button>
      </div>
      <input
        type="range"
        className="scrubber"
        min={0}
        max={Math.max(pb.total, 1)}
        step={1}
        value={pb.step}
        disabled={disabled}
        onChange={(e) => pb.setStep(Number(e.target.value))}
        aria-label="Iteration scrubber"
        aria-valuetext={`Step ${pb.step} of ${pb.total}`}
        style={{ ['--pct' as string]: `${pb.total ? (pb.step / pb.total) * 100 : 0}%` }}
      />
      <span className="pb-count" aria-live="off">
        Step <b>{pb.step}</b> / {pb.total}
      </span>
      <div className="speed" role="radiogroup" aria-label="Playback speed">
        {SPEEDS.map((s) => (
          <button key={s} type="button" role="radio" aria-checked={pb.speed === s} className={pb.speed === s ? 'active' : ''} onClick={() => pb.setSpeed(s)}>
            {s}x
          </button>
        ))}
      </div>
    </div>
  );
}

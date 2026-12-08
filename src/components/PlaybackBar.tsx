import type { Playback } from '../lib/usePlayback';

const SPEEDS = [0.5, 1, 2, 4];

/** Step-through controls. Text buttons, so each one says what it does. */
export default function PlaybackBar({ pb }: { pb: Playback }) {
  const disabled = pb.total === 0;
  return (
    <div className="playback" role="group" aria-label="Step through the iterations">
      <div className="pb-buttons">
        <button type="button" className="btn btn-sm" onClick={pb.reset} disabled={disabled} title="Shortcut: R or Home">
          First
        </button>
        <button type="button" className="btn btn-sm" onClick={pb.back} disabled={disabled || pb.step === 0} title="Shortcut: left arrow key">
          Previous
        </button>
        <button type="button" className="btn btn-sm pb-play" onClick={pb.toggle} disabled={disabled} title="Shortcut: Space">
          {pb.playing ? 'Pause' : 'Play'}
        </button>
        <button type="button" className="btn btn-sm" onClick={pb.forward} disabled={disabled || pb.step >= pb.total} title="Shortcut: right arrow key">
          Next
        </button>
        <button type="button" className="btn btn-sm" onClick={pb.end} disabled={disabled} title="Shortcut: End">
          Last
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
        aria-label="Iteration"
        aria-valuetext={`Step ${pb.step} of ${pb.total}`}
      />
      <span className="pb-count">
        Step {pb.step} of {pb.total}
      </span>
      <label className="speed">
        Speed
        <select value={String(pb.speed)} onChange={(e) => pb.setSpeed(Number(e.target.value))}>
          {SPEEDS.map((s) => (
            <option key={s} value={String(s)}>
              {s}x
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

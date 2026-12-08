import { useCallback, useEffect, useRef, useState } from 'react';

export interface Playback {
  step: number;
  total: number;
  playing: boolean;
  speed: number;
  setStep: (s: number) => void;
  play: () => void;
  pause: () => void;
  toggle: () => void;
  back: () => void;
  forward: () => void;
  reset: () => void;
  end: () => void;
  setSpeed: (s: number) => void;
}

/**
 * Runs are precomputed; playback only moves an index in [0, total].
 * Step 0 is the setup (before iteration 1); step k shows iteration k.
 */
export function usePlayback(total: number, speed: number, setSpeed: (s: number) => void): Playback {
  const [step, setStepRaw] = useState(total);
  const [playing, setPlaying] = useState(false);
  const totalRef = useRef(total);
  totalRef.current = total;

  const clamp = (s: number) => Math.max(0, Math.min(totalRef.current, Math.round(s)));
  const setStep = useCallback((s: number) => setStepRaw(clamp(s)), []); // eslint-disable-line

  useEffect(() => {
    setStepRaw((s) => Math.min(s, total));
  }, [total]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setStepRaw((s) => {
        if (s >= totalRef.current) {
          setPlaying(false);
          return s;
        }
        return s + 1;
      });
    }, 650 / speed);
    return () => window.clearInterval(id);
  }, [playing, speed]);

  // Never expose a step beyond the current run (a new, shorter run can arrive before the effect above).
  const safeStep = Math.min(step, total);

  return {
    step: safeStep,
    total,
    playing,
    speed,
    setStep: (s) => {
      setPlaying(false);
      setStep(s);
    },
    play: () => {
      if (step >= total) setStepRaw(0);
      setPlaying(true);
    },
    pause: () => setPlaying(false),
    toggle: () => {
      if (playing) setPlaying(false);
      else {
        if (step >= total) setStepRaw(0);
        setPlaying(true);
      }
    },
    back: () => {
      setPlaying(false);
      setStepRaw((s) => clamp(s - 1));
    },
    forward: () => {
      setPlaying(false);
      setStepRaw((s) => clamp(s + 1));
    },
    reset: () => {
      setPlaying(false);
      setStepRaw(0);
    },
    end: () => {
      setPlaying(false);
      setStepRaw(totalRef.current);
    },
    setSpeed,
  };
}

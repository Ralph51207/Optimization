import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { BisectionCriterion, Goal, SecantCriterion, SecantMode } from '../engine/types';
import type { Preset } from '../content/presets';
import { BADGES, type BadgeId } from '../content/badges';

export interface Inputs {
  inputTab: 'expr' | 'poly';
  expr: string;
  polyCoeffs: string[]; // high -> low degree
  a: string;
  b: string;
  x0: string;
  x1: string;
  tol: string;
  maxIter: string;
  goal: Goal;
  bisCriterion: BisectionCriterion;
  secCriterion: SecantCriterion;
  secMode: SecantMode;
  versusCustomGuesses: boolean;
}

export interface Settings {
  decimals: number;
  sci: boolean;
  showDf: boolean;
  showD2f: boolean;
  narrator: boolean;
  speed: number;
  theme: 'light' | 'dark';
}

export interface Toast {
  id: number;
  title: string;
  body: string;
}

interface State {
  inputs: Inputs;
  settings: Settings;
  stars: Record<string, number>;
  badges: BadgeId[];
  toasts: Toast[];
  /** Set by the Home form: the Bisection page runs once as soon as it opens. */
  autoRun: boolean;
  setAutoRun: (v: boolean) => void;
  setInput: <K extends keyof Inputs>(key: K, value: Inputs[K]) => void;
  setInputs: (patch: Partial<Inputs>) => void;
  setSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  loadPreset: (p: Preset) => void;
  award: (id: BadgeId) => void;
  setStars: (levelId: string, stars: number) => void;
  resetProgress: () => void;
  dismissToast: (id: number) => void;
}

export const DEFAULT_INPUTS: Inputs = {
  inputTab: 'expr',
  expr: '(x-2)^2',
  polyCoeffs: ['1', '-4', '4'],
  a: '0',
  b: '5',
  x0: '0',
  x1: '5',
  tol: '1e-4',
  maxIter: '50',
  goal: 'min',
  bisCriterion: 'halfwidth',
  secCriterion: 'step',
  secMode: 'optimize',
  versusCustomGuesses: false,
};

const DEFAULT_SETTINGS: Settings = {
  decimals: 6,
  sci: false,
  showDf: false,
  showD2f: false,
  narrator: true,
  speed: 1,
  theme: 'light',
};

let toastId = 1;

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      inputs: DEFAULT_INPUTS,
      settings: DEFAULT_SETTINGS,
      stars: {},
      badges: [],
      toasts: [],
      autoRun: false,
      setAutoRun: (v) => set({ autoRun: v }),
      setInput: (key, value) => set((s) => ({ inputs: { ...s.inputs, [key]: value } })),
      setInputs: (patch) => set((s) => ({ inputs: { ...s.inputs, ...patch } })),
      setSetting: (key, value) => set((s) => ({ settings: { ...s.settings, [key]: value } })),
      loadPreset: (p) =>
        set((s) => ({
          inputs: {
            ...s.inputs,
            inputTab: 'expr',
            expr: p.expr,
            a: String(p.a),
            b: String(p.b),
            x0: String(p.x0),
            x1: String(p.x1),
          },
        })),
      award: (id) => {
        if (get().badges.includes(id)) return;
        const def = BADGES.find((b) => b.id === id)!;
        set((s) => ({
          badges: [...s.badges, id],
          toasts: [...s.toasts, { id: toastId++, title: `You earned the ${def.name} badge.`, body: def.description }],
        }));
      },
      setStars: (levelId, stars) =>
        set((s) => ({ stars: { ...s.stars, [levelId]: Math.max(s.stars[levelId] ?? 0, stars) } })),
      resetProgress: () => set({ stars: {}, badges: [] }),
      dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
    }),
    {
      name: 'optiquest-v1',
      partialize: (s) => ({ inputs: s.inputs, settings: s.settings, stars: s.stars, badges: s.badges }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<State>;
        return {
          ...current,
          ...p,
          inputs: { ...DEFAULT_INPUTS, ...(p.inputs ?? {}) },
          settings: { ...DEFAULT_SETTINGS, ...(p.settings ?? {}) },
          toasts: [],
          autoRun: false,
        };
      },
    },
  ),
);

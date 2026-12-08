export type BadgeId = 'first-run' | 'bracketed' | 'showdown' | 'trap-spotter' | 'predictor' | 'arena';

export const BADGES: { id: BadgeId; name: string; description: string }[] = [
  { id: 'first-run', name: 'First Run', description: 'Ran a method for the first time.' },
  { id: 'bracketed', name: 'Bracketed', description: 'Fixed an invalid bracket with the helper.' },
  { id: 'showdown', name: 'Showdown', description: 'Completed a Versus run.' },
  { id: 'trap-spotter', name: 'Trap Spotter', description: 'Triggered a failure on a trap function.' },
  { id: 'predictor', name: 'Predictor', description: 'Predicted an iteration count within ±2.' },
  { id: 'arena', name: 'Arena Complete', description: 'Ran every preset in the Arena.' },
];

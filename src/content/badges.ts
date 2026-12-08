export type BadgeId = 'first-run' | 'bracketed' | 'showdown' | 'trap-spotter' | 'predictor' | 'arena';

export const BADGES: { id: BadgeId; name: string; description: string }[] = [
  { id: 'first-run', name: 'First Run', description: 'You ran a method for the first time.' },
  { id: 'bracketed', name: 'Bracketed', description: 'You used Find a valid interval to fix an interval that did not work.' },
  { id: 'showdown', name: 'Showdown', description: 'You compared both methods on one function.' },
  { id: 'trap-spotter', name: 'Trap Spotter', description: 'You made a method fail on one of the hard cases.' },
  { id: 'predictor', name: 'Predictor', description: 'You predicted the number of iterations to within 2.' },
  { id: 'arena', name: 'Arena Complete', description: 'You ran both methods on all the example functions.' },
];

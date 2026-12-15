/** Semantic feedback events for FORMIQ Sense. */
export type SenseEvent =
  | 'tap'
  | 'select'
  | 'tick'
  | 'commit'
  | 'success'
  | 'error'
  | 'warn'
  | 'restTick'
  | 'restGo';

export type SenseClip = 'tick' | 'select' | 'commit' | 'success' | 'error' | 'rest_go';

export type SensePrefs = {
  haptics: boolean;
  cues: boolean;
  uiSounds: boolean;
  restHaptics: boolean;
  restCues: boolean;
};

export const DEFAULT_SENSE_PREFS: SensePrefs = {
  haptics: true,
  cues: true,
  uiSounds: false,
  restHaptics: true,
  restCues: true,
};

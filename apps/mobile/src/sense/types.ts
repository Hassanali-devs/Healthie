/** Semantic feedback events for FLEX Sense. */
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
  /** FLEX Voice: spoken coach during workouts and runs. */
  voiceCoach: boolean;
  /** When off, the coach keeps instructions (sets, rest, splits) and drops hype lines. */
  voiceHype: boolean;
  /** Recorded coach voice (`VoicePackId`). */
  voicePack: string;
};

export const DEFAULT_SENSE_PREFS: SensePrefs = {
  haptics: true,
  cues: true,
  uiSounds: false,
  restHaptics: true,
  restCues: true,
  voiceCoach: true,
  voiceHype: true,
  voicePack: 'blaze',
};

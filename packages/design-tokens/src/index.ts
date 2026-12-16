/**
 * FLEX brand design tokens.
 * Source of truth: assets/flex/design-tokens.json (Complete Brand Kit).
 * Primary lime is #C7FF32 — do not use bright lime text on white; use primaryOnLight.
 */

export const brand = {
  name: 'FLEX',
  primary: '#C7FF32',
  background: '#000000',
  surface: '#1A1A1A',
  text: '#FFFFFF',
  textSecondary: '#A3A3A3',
  primaryOnLight: '#365600',
  textOnPrimary: '#000000',
} as const;

/** Light surfaces (rare; product defaults dark). */
export const colors = {
  background: '#F4F5F0',
  surface: '#FFFFFF',
  ink: '#0A0A0A',
  secondary: '#6B6F66',
  primary: brand.primaryOnLight,
  primarySoft: '#EAF7B0',
  divider: '#E4E6DC',
  success: '#3D8B4A',
  warning: '#C47A12',
  amber: '#D69A54',
  protein: brand.primaryOnLight,
  carbs: '#D69A54',
  fat: '#7A9E3E',
  accent: brand.primary,
  cardMuted: '#EDEFE6',
  chip: '#1A1A1A',
  chipText: '#FFFFFF',
  primaryOnLight: brand.primaryOnLight,
  textOnPrimary: brand.textOnPrimary,
} as const;

/** Default product palette — dark + electric lime. */
export const darkColors = {
  background: brand.background,
  surface: brand.surface,
  ink: brand.text,
  secondary: brand.textSecondary,
  primary: brand.primary,
  primarySoft: '#1F2A0A',
  divider: '#2A2A2A',
  success: brand.primary,
  warning: '#FFB84D',
  amber: '#FFB84D',
  protein: brand.primary,
  carbs: '#FFB84D',
  fat: '#9BCF4A',
  accent: brand.primary,
  cardMuted: '#242424',
  chip: '#2A2A2A',
  chipText: brand.text,
  primaryOnLight: brand.primaryOnLight,
  textOnPrimary: brand.textOnPrimary,
} as const;

export const radius = {
  card: 28,
  hero: 32,
  button: 28,
  tab: 36,
  thumbnail: 16,
  pill: 999,
  metric: 24,
} as const;

export const space = [4, 8, 12, 16, 20, 24, 32, 40] as const;

export const type = {
  largeTitle: 34,
  section: 20,
  body: 16,
  caption: 12,
  stat: 40,
} as const;

export const motion = {
  spring: { damping: 18, stiffness: 180, mass: 0.85 },
  softSpring: { damping: 22, stiffness: 140, mass: 1 },
  snappy: { damping: 16, stiffness: 260, mass: 0.7 },
  duration: { fast: 180, base: 280, slow: 420 },
} as const;

export const logo = {
  clearSpace: 'at least 10% of mark width',
  minMonogramPt: 24,
  minHorizontalPt: 100,
} as const;

export const referenceViewport = { width: 402, height: 874, scale: 3 } as const;

export const minTouch = { ios: 44, android: 48 } as const;

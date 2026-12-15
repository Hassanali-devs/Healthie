export const colors = {
  background: '#F4F5F0',
  surface: '#FFFFFF',
  ink: '#0A0A0A',
  secondary: '#6B6F66',
  primary: '#A8D400',
  primarySoft: '#EAF7B0',
  divider: '#E4E6DC',
  success: '#3D8B4A',
  warning: '#C47A12',
  amber: '#D69A54',
  protein: '#A8D400',
  carbs: '#D69A54',
  fat: '#7A9E3E',
  accent: '#C8FF32',
  cardMuted: '#EDEFE6',
  chip: '#1A1A1A',
  chipText: '#FFFFFF',
} as const;

export const darkColors = {
  background: '#000000',
  surface: '#1A1A1A',
  ink: '#FFFFFF',
  secondary: '#A0A0A0',
  primary: '#C8FF32',
  primarySoft: '#1F2A0A',
  divider: '#2A2A2A',
  success: '#C8FF32',
  warning: '#FFB84D',
  amber: '#FFB84D',
  protein: '#C8FF32',
  carbs: '#FFB84D',
  fat: '#9BCF4A',
  accent: '#C8FF32',
  cardMuted: '#242424',
  chip: '#2A2A2A',
  chipText: '#FFFFFF',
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

export const referenceViewport = { width: 402, height: 874, scale: 3 } as const;

export const minTouch = { ios: 44, android: 48 } as const;

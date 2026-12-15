import { colors, darkColors, motion, radius } from '@formiq/design-tokens';

/** Brand is dark + neon lime. Follow system only when light is preferred; design defaults dark. */
export function useTheme() {
  const scheme: 'dark' | 'light' = 'dark';
  const palette = scheme === 'dark' ? darkColors : colors;
  return {
    scheme,
    ...palette,
    radius,
    motion,
    card: palette.surface,
    glass: 'rgba(18,18,18,0.92)',
    input: '#242424',
    muted: palette.secondary,
    onPrimary: '#0A0A0A',
    hero: palette.primary,
    barInactive: '#2A2A2A',
    overlay: 'rgba(0,0,0,0.45)',
  };
}

export type AppTheme = ReturnType<typeof useTheme>;

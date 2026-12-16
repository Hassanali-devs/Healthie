import { brand, colors, darkColors, motion, radius } from '@flex/design-tokens';

/** FLEX brand: dark + electric lime (#C7FF32). Defaults dark. */
export function useTheme() {
  const scheme: 'dark' | 'light' = 'dark';
  const palette = scheme === 'dark' ? darkColors : colors;
  return {
    scheme,
    brandName: brand.name,
    ...palette,
    radius,
    motion,
    card: palette.surface,
    glass: 'rgba(18,18,18,0.92)',
    input: '#242424',
    muted: palette.secondary,
    onPrimary: brand.textOnPrimary,
    hero: palette.primary,
    barInactive: '#2A2A2A',
    overlay: 'rgba(0,0,0,0.45)',
  };
}

export type AppTheme = ReturnType<typeof useTheme>;

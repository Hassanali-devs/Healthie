import { brand as tokenBrand, logo, darkColors, colors } from '@flex/design-tokens';

/**
 * Complete FLEX brand identity for the app.
 * Derived from FLEX_Complete_Brand_Kit — single source of truth for product UI.
 */
export const FLEX_IDENTITY = {
  name: tokenBrand.name,
  tagline: 'Train. Fuel. Recover.',
  displayName: 'FLEX',
  products: {
    core: 'FLEX',
    ai: 'FLEX AI',
    pro: 'FLEX PRO',
  },

  colors: {
    primary: tokenBrand.primary,
    background: tokenBrand.background,
    surface: tokenBrand.surface,
    text: tokenBrand.text,
    textSecondary: tokenBrand.textSecondary,
    primaryOnLight: tokenBrand.primaryOnLight,
    textOnPrimary: tokenBrand.textOnPrimary,
    /** Soft lime wash for icon wells on dark UI */
    primarySoft: darkColors.primarySoft,
    divider: darkColors.divider,
    warning: darkColors.warning,
    /** Light-theme equivalents when needed */
    light: {
      background: colors.background,
      surface: colors.surface,
      ink: colors.ink,
      secondary: colors.secondary,
      primary: colors.primary,
    },
  },

  usage: {
    /** Headers / nav */
    headerLogo: 'horizontal' as const,
    /** Welcome / splash in-app */
    welcomeLogo: 'stacked' as const,
    /** Small branding, loaders, favicons */
    markLogo: 'monogram' as const,
    /** Coach surfaces */
    coach: 'flex-ai' as const,
    /** Premium / subscription surfaces — not a purchase button by itself */
    premium: 'flex-pro' as const,
  },

  logo,

  rules: [
    'Primary lime #C7FF32 on black; cards #1A1A1A; white text.',
    'Dark-on-lime controls use black text (#000000).',
    'On light backgrounds use dark green #365600 — never bright lime text on white.',
    'Horizontal-on-dark in headers; stacked-on-dark for welcome; monogram-lime for small branding.',
    'Do not stretch, rotate, outline, glow, or arbitrarily recolor logos.',
    'Keep at least 10% clear space; preserve aspect ratio.',
    'Use FLEX AI for coach; FLEX PRO for premium — PRO is not a purchase CTA alone.',
    'System splash uses splash-mark.png on #000000; welcome portraits are in-app only.',
    'Respect Reduce Motion; logo-reveal once at launch; logo-pulse only while waiting for real work.',
  ] as const,

  gamification: {
    achievementTilePt: { compact: 56, standard: 72, large: 88 } as const,
    achievementDetailPt: { min: 112, max: 160 } as const,
    unlockArtPt: { min: 160, max: 220 } as const,
    resizeMode: 'contain' as const,
  },

  splash: {
    backgroundColor: '#000000',
    imageWidth: 240,
    resizeMode: 'contain' as const,
  },
} as const;

export type FlexIdentity = typeof FLEX_IDENTITY;

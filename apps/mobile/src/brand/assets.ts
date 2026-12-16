/**
 * FLEX runtime brand assets — static Metro requires only.
 * Paths relative to apps/mobile/assets/flex (Complete Brand Kit).
 * Do not require overview boards, contact sheets, or original crops.
 */

export const brandLogos = {
  monogramLime: require('../../assets/flex/branding/logos/monogram-lime.png'),
  monogramWhite: require('../../assets/flex/branding/logos/monogram-white.png'),
  monogramBlack: require('../../assets/flex/branding/logos/monogram-black.png'),
  monogramOnDark: require('../../assets/flex/branding/logos/monogram-on-dark.png'),
  monogramOnLight: require('../../assets/flex/branding/logos/monogram-on-light.png'),

  horizontalLime: require('../../assets/flex/branding/logos/horizontal-lime.png'),
  horizontalWhite: require('../../assets/flex/branding/logos/horizontal-white.png'),
  horizontalBlack: require('../../assets/flex/branding/logos/horizontal-black.png'),
  horizontalOnDark: require('../../assets/flex/branding/logos/horizontal-on-dark.png'),
  horizontalOnLight: require('../../assets/flex/branding/logos/horizontal-on-light.png'),

  stackedLime: require('../../assets/flex/branding/logos/stacked-lime.png'),
  stackedWhite: require('../../assets/flex/branding/logos/stacked-white.png'),
  stackedBlack: require('../../assets/flex/branding/logos/stacked-black.png'),
  stackedOnDark: require('../../assets/flex/branding/logos/stacked-on-dark.png'),
  stackedOnLight: require('../../assets/flex/branding/logos/stacked-on-light.png'),

  wordmarkLime: require('../../assets/flex/branding/logos/wordmark-lime.png'),
  wordmarkWhite: require('../../assets/flex/branding/logos/wordmark-white.png'),
  wordmarkBlack: require('../../assets/flex/branding/logos/wordmark-black.png'),
  wordmarkOnDark: require('../../assets/flex/branding/logos/wordmark-on-dark.png'),
  wordmarkOnLight: require('../../assets/flex/branding/logos/wordmark-on-light.png'),
} as const;

export const brandCapsules = {
  lime: require('../../assets/flex/branding/capsule/flex-lime.png'),
  white: require('../../assets/flex/branding/capsule/flex-white.png'),
  black: require('../../assets/flex/branding/capsule/flex-black.png'),
} as const;

export const brandFlexAi = {
  avatar: require('../../assets/flex/branding/flex-ai/avatar.png'),
  lockupOnDark: require('../../assets/flex/branding/flex-ai/lockup-on-dark.png'),
  lockupOnLight: require('../../assets/flex/branding/flex-ai/lockup-on-light.png'),
  lockupBadge: require('../../assets/flex/branding/flex-ai/lockup-badge.png'),
} as const;

export const brandFlexPro = {
  avatar: require('../../assets/flex/branding/flex-pro/avatar.png'),
  lockupOnDark: require('../../assets/flex/branding/flex-pro/lockup-on-dark.png'),
  lockupOnLight: require('../../assets/flex/branding/flex-pro/lockup-on-light.png'),
  lockupBadge: require('../../assets/flex/branding/flex-pro/lockup-badge.png'),
} as const;

export const brandSplash = {
  mark: require('../../assets/flex/splash/splash-mark.png'),
  lockup: require('../../assets/flex/splash/splash-lockup.png'),
  welcomePortrait: require('../../assets/flex/splash/in-app-welcome-portrait.png'),
  welcomeTablet: require('../../assets/flex/splash/in-app-welcome-tablet.png'),
} as const;

export const brandAnimations = {
  logoPulse: require('../../assets/flex/animations/logo-pulse.json'),
  logoReveal: require('../../assets/flex/animations/logo-reveal.json'),
} as const;

export type LogoVariant =
  | 'monogram'
  | 'horizontal'
  | 'stacked'
  | 'wordmark'
  | 'capsule'
  | 'flex-ai'
  | 'flex-pro';

export type LogoSurface = 'dark' | 'light' | 'lime' | 'white' | 'black';

/** Pick the correct lockup for a UI surface. Never stretch, rotate, outline, or glow. */
export function resolveLogo(variant: LogoVariant, surface: LogoSurface = 'dark') {
  if (variant === 'capsule') {
    if (surface === 'white') return brandCapsules.white;
    if (surface === 'black') return brandCapsules.black;
    return brandCapsules.lime;
  }
  if (variant === 'flex-ai') {
    return surface === 'light' ? brandFlexAi.lockupOnLight : brandFlexAi.lockupOnDark;
  }
  if (variant === 'flex-pro') {
    return surface === 'light' ? brandFlexPro.lockupOnLight : brandFlexPro.lockupOnDark;
  }

  const map = {
    monogram: {
      dark: brandLogos.monogramOnDark,
      light: brandLogos.monogramOnLight,
      lime: brandLogos.monogramLime,
      white: brandLogos.monogramWhite,
      black: brandLogos.monogramBlack,
    },
    horizontal: {
      dark: brandLogos.horizontalOnDark,
      light: brandLogos.horizontalOnLight,
      lime: brandLogos.horizontalLime,
      white: brandLogos.horizontalWhite,
      black: brandLogos.horizontalBlack,
    },
    stacked: {
      dark: brandLogos.stackedOnDark,
      light: brandLogos.stackedOnLight,
      lime: brandLogos.stackedLime,
      white: brandLogos.stackedWhite,
      black: brandLogos.stackedBlack,
    },
    wordmark: {
      dark: brandLogos.wordmarkOnDark,
      light: brandLogos.wordmarkOnLight,
      lime: brandLogos.wordmarkLime,
      white: brandLogos.wordmarkWhite,
      black: brandLogos.wordmarkBlack,
    },
  } as const;

  return map[variant][surface];
}

/** Running module tokens — aligned with FLEX_Running_Feature_Kit/design-tokens.json */
export const runTokens = {
  colors: {
    background: '#080C0E',
    surface: '#151C1D',
    surfaceRaised: '#1C2527',
    border: '#2C3638',
    primary: '#C7FF32',
    text: '#F5F7F6',
    secondary: '#AAB4B5',
    heart: '#FF606D',
    pace: '#45C8EE',
    warning: '#FFC277',
  },
  spacing: { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 },
  radius: { card: 18, sheet: 28, pill: 999, dock: 40 },
  type: {
    body: 16,
    caption: 13,
    title: 30,
    distance: 60,
  },
} as const;

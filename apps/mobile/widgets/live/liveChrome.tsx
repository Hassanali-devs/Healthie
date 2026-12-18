/**
 * Design tokens for Live Activities — documentation / app-side reference only.
 *
 * DO NOT import these helpers into `*LiveActivity.tsx` files.
 * The `'widget'` directive serializes only the layout function body into App Group
 * storage. Names like `livePalette` are not available in the widget JS runtime, so
 * importing this module into a Live Activity crashes the banner into a black bar.
 * Keep colors and chrome inlined inside each `'widget'` function instead.
 */

export type LiveAccent = 'lime' | 'amber' | 'cyan' | 'rose';

export const LIVE_COLORS = {
  lime: '#C7FF32',
  limeDim: '#E9F5D0',
  cyan: '#45C8EE',
  amber: '#FFC277',
  rose: '#FF7A7A',
  ink: '#F5F7F6',
  muted: '#8E9A9B',
  faint: '#5E6A6B',
  charcoal: '#080C0E',
} as const;

import type { TextStyle } from 'react-native';

/** FLEX display face — heavy italic used for screen titles, section headers and hero numbers. */
export const display: TextStyle = { fontWeight: '900', fontStyle: 'italic' };

export function displayTitle(size: number): TextStyle {
  return { ...display, fontSize: size, lineHeight: Math.round(size * 1.16), letterSpacing: -Math.round(size * 0.038 * 10) / 10 };
}

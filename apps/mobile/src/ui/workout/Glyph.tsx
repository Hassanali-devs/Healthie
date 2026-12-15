import Svg, { Path } from 'react-native-svg';

const PATHS = {
  check: 'm5 12.5 4.5 4.5L19 7',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  swap: 'M16 3.5 19.5 7 16 10.5M19.5 7H8M8 13.5 4.5 17 8 20.5M4.5 17H16',
  repeat: 'M4 12a8 8 0 1 0 2.4-5.7M4 4.5v4h4',
  expand: 'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7',
} as const;

export type GlyphName = keyof typeof PATHS;

export function Glyph({ name, color, size = 18, weight = 2.4 }: { name: GlyphName; color: string; size?: number; weight?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d={PATHS[name]} stroke={color} strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

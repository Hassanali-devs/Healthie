import Svg, { Path } from 'react-native-svg';

const PATHS = {
  check: 'm5 12.5 4.5 4.5L19 7',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  swap: 'M16 3.5 19.5 7 16 10.5M19.5 7H8M8 13.5 4.5 17 8 20.5M4.5 17H16',
  repeat: 'M4 12a8 8 0 1 0 2.4-5.7M4 4.5v4h4',
  expand: 'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7',

  // Prescription
  layers: 'M12 4 3 9l9 5 9-5-9-5zM3 14l9 5 9-5',
  stopwatch: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4M9.5 2h5',
  hourglass: 'M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9',

  // Coaching steps
  target: 'M12 19a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM12 2v4M12 18v4M2 12h4M18 12h4M12 12h.01',
  bulb: 'M9.5 18h5M10.5 21h3M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z',
  alert: 'M12 4 2.5 20h19L12 4zM12 10v4.5M12 17.5h.01',
  camera: 'M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',

  // Movement patterns
  squat: 'M12 4v13M8 8l4-4 4 4M8 13l4 4 4-4M5 21h14',
  hinge: 'M9 21v-8l7.5-6.5M15 8.3v6M21.3 4.6a1.8 1.8 0 1 0-3.6 0 1.8 1.8 0 0 0 3.6 0z',
  push: 'M4 5v14M9 12h11M16 8l4 4-4 4',
  pull: 'M4 5v14M20 12H9M13 8l-4 4 4 4',
  carry: 'M3 11h15M14 7l4 4-4 4M5 19h3M11 19h3M17 19h3',
  core: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  cardio: 'M2 13h4l2.5-6 4 11 3-8 1.5 3H22',

  // Equipment
  dumbbells: 'M7.5 12h9M7.5 8v8M16.5 8v8M4.5 10v4M19.5 10v4',
  barbell: 'M2 12h20M6 7v10M18 7v10M9 9v6M15 9v6',
  kettlebell: 'M9 8.5V7a3 3 0 0 1 6 0v1.5M8 9.5h8l1.5 3.5v5A3.5 3.5 0 0 1 14 21.5h-4A3.5 3.5 0 0 1 6.5 18v-5L8 9.5z',
  machines: 'M6 3v18M6 3h9M15 3v7M12 10h6v5h-6zM3 21h15',
  bodyweight: 'M12 7.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4zM12 8.5V15M7 10.5l5 1.5 5-1.5M8.5 21l3.5-6 3.5 6',
  bands: 'M3 12c3-5 6-5 9 0s6 5 9 0M3 12h.01M21 12h.01',
} as const;

export type GlyphName = keyof typeof PATHS;

/** Catalog fields such as an exercise's movement pattern are plain strings; this narrows them to a drawable glyph. */
export function isGlyphName(name: string): name is GlyphName {
  return Object.prototype.hasOwnProperty.call(PATHS, name);
}

export function Glyph({ name, color, size = 18, weight = 2.4 }: { name: GlyphName; color: string; size?: number; weight?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d={PATHS[name]} stroke={color} strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

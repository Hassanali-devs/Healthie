import Svg, { G, Path } from 'react-native-svg';

/** The four rounded viewfinder corners of the Snap mark, in a 32 × 32 box. */
const VIEWFINDER =
  'M1.8 9.4 V7.0 A5 5 0 0 1 6.8 1.8 H9.2 M22.8 1.8 H25.2 A5 5 0 0 1 30.2 7.0 V9.4 M30.2 22.6 V25.0 A5 5 0 0 1 25.2 30.2 H22.8 M9.2 30.2 H6.8 A5 5 0 0 1 1.8 25.0 V22.6';

/** The Snap mark's corners on their own, at any size, for framing something other than the F. */
export function ViewfinderCorners({ color, size, weight = 3 }: { color: string; size: number; weight?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      <Path d={VIEWFINDER} stroke={color} strokeWidth={(weight * 32) / size} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

/**
 * Snap mark: FLEX F + viewfinder corners.
 * Reference lock: outer mark ≈ 60% of lime circle, F ≈ 35%.
 * Corners sit near the viewBox edge so glyphSize maps 1:1 to on-screen mark size.
 */
export function SnapGlyph({ color, size }: { color: string; size: number }) {
  const stroke = {
    stroke: color,
    strokeWidth: 1.85,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };
  // F ≈ 35% of FAB → within a 0.60×FAB glyph, F ≈ 58% of the viewBox → scale ≈ 0.0375
  const monogramScale = 0.0375;
  const monogramX = (32 - 497 * monogramScale) / 2;
  const monogramY = (32 - 366 * monogramScale) / 2 + 0.15;
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      <Path
        {...stroke}
        d={VIEWFINDER}
      />
      <G transform={`translate(${monogramX} ${monogramY}) scale(${monogramScale})`}>
        <Path
          fill={color}
          d="M384,158 L381,155 L378,155 L377,154 L159,154 L158,155 L149,155 L148,156 L139,157 L130,160 L127,162 L125,162 L113,168 L99,178 L88,189 L73,210 L31,293 L31,295 L28,301 L26,303 L16,323 L16,325 L11,335 L6,343 L6,345 L0,356 L0,362 L1,364 L4,366 L92,366 L93,365 L97,365 L101,363 L104,363 L112,359 L125,348 L132,338 L134,333 L136,331 L139,324 L141,322 L144,315 L146,313 L148,308 L150,306 L153,299 L155,297 L168,273 L179,261 L186,257 L192,255 L195,255 L196,254 L301,254 L302,253 L313,252 L328,246 L343,235 L354,221 L385,167 L385,160 Z"
        />
        <Path
          fill={color}
          d="M61,164 L62,164 L69,156 L70,156 L84,143 L100,132 L118,123 L133,118 L146,116 L147,115 L165,114 L166,113 L411,113 L412,112 L416,112 L417,111 L423,110 L434,105 L443,99 L457,85 L467,69 L470,62 L477,51 L481,42 L483,40 L496,15 L496,12 L497,11 L496,5 L493,2 L487,0 L224,0 L223,1 L214,1 L213,2 L207,2 L206,3 L197,4 L196,5 L193,5 L181,9 L162,18 L151,25 L137,36 L120,54 L106,74 L98,90 L96,92 Z"
        />
      </G>
    </Svg>
  );
}

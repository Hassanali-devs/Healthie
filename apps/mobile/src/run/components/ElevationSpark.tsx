import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import type { RunPoint } from '../types';

export function ElevationSpark({
  points,
  height = 56,
  width = 320,
}: {
  points: RunPoint[];
  height?: number;
  width?: number;
}) {
  const { line, area } = useMemo(() => {
    const alts = points.map((p) => p.altitude).filter((v): v is number => v != null && Number.isFinite(v));
    if (alts.length < 2) {
      return {
        line: `M0 ${height * 0.65} Q${width * 0.25} ${height * 0.35} ${width * 0.5} ${height * 0.55} T${width} ${height * 0.45}`,
        area: `M0 ${height} L0 ${height * 0.65} Q${width * 0.25} ${height * 0.35} ${width * 0.5} ${height * 0.55} T${width} ${height * 0.45} L${width} ${height} Z`,
      };
    }
    const min = Math.min(...alts);
    const max = Math.max(...alts);
    const span = Math.max(max - min, 1);
    const coords = alts.map((alt, i) => {
      const x = (i / (alts.length - 1)) * width;
      const y = height - ((alt - min) / span) * (height * 0.75) - height * 0.1;
      return [x, y] as const;
    });
    const linePath = coords.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
    const areaPath = `${linePath} L${width} ${height} L0 ${height} Z`;
    return { line: linePath, area: areaPath };
  }, [points, height, width]);

  return (
    <View style={[styles.wrap, { height }]}>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="elevFill" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#C7FF32" stopOpacity="0.35" />
            <Stop offset="1" stopColor="#C7FF32" stopOpacity="0.02" />
          </LinearGradient>
        </Defs>
        <Path d={area} fill="url(#elevFill)" />
        <Path d={line} stroke="#C7FF32" strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', overflow: 'hidden' },
});

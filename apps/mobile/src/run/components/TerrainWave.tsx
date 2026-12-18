import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

/** Kit terrain-wave graphic — native SVG, not a screenshot crop. */
export function TerrainWave({ height = 72 }: { height?: number }) {
  return (
    <View style={[styles.wrap, { height }]} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 400 96" preserveAspectRatio="none">
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((i) => (
          <Path
            key={i}
            d={`M0 ${58 + i * 2} Q55 ${8 + i * 2} 115 ${45 + i * 2} T240 ${40 + i * 2} T400 ${50 + i * 2}`}
            fill="none"
            stroke="#C7FF32"
            strokeOpacity={0.06 + i * 0.018}
            strokeWidth={0.9}
          />
        ))}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', overflow: 'hidden' },
});

import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { useTheme } from '../theme';
import { BACK_BODY, BODY_VIEWBOX, FRONT_BODY, muscleGroups, type BodyShape, type MuscleGroup } from './bodyShapes';

const REST = 'rgba(255,255,255,0.12)';

function Figure({ shapes, active, label, height, lit }: { shapes: BodyShape[]; active: MuscleGroup[]; label: string; height: number; lit: string }) {
  const theme = useTheme();
  const width = Math.round((height * BODY_VIEWBOX.width) / BODY_VIEWBOX.height);
  const works = shapes.some((shape) => shape.group !== null && active.includes(shape.group));
  return (
    // The side that does none of the work steps back so the eye lands on the lit one.
    <View style={[styles.figure, { opacity: works || !active.length ? 1 : 0.5 }]}>
      <Svg width={width} height={height} viewBox={`0 0 ${BODY_VIEWBOX.width} ${BODY_VIEWBOX.height}`}>
        {shapes.map((shape, index) => {
          const color = shape.group !== null && active.includes(shape.group) ? lit : REST;
          if (shape.kind === 'circle') return <Circle key={index} cx={shape.cx} cy={shape.cy} r={shape.r} fill={color} />;
          if (shape.kind === 'rect') return <Rect key={index} x={shape.x} y={shape.y} width={shape.w} height={shape.h} rx={shape.r} fill={color} />;
          return <Line key={index} x1={shape.x1} y1={shape.y1} x2={shape.x2} y2={shape.y2} stroke={color} strokeWidth={shape.w} strokeLinecap="round" />;
        })}
      </Svg>
      <Text style={[styles.label, { color: theme.muted }]}>{label}</Text>
    </View>
  );
}

/** Front and back figures with the worked muscle lit in lime. */
export function MuscleMap({ muscle, height = 132 }: { muscle: string; height?: number }) {
  const theme = useTheme();
  const active = muscleGroups(muscle);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`Body diagram with ${muscle} highlighted`} style={styles.row}>
      <Figure shapes={FRONT_BODY} active={active} label="Front" height={height} lit={theme.primary} />
      <Figure shapes={BACK_BODY} active={active} label="Back" height={height} lit={theme.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12 },
  figure: { alignItems: 'center' },
  label: { fontSize: 10, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase', marginTop: 8 },
});

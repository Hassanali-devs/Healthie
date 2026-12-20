import { StyleSheet, View } from 'react-native';
import type { Effort, WorkoutPhase } from '../workouts/types';
import { cine } from './Cinematic';

const LEVEL: Record<Effort, number> = { walk: 0.22, easy: 0.4, steady: 0.62, hard: 0.86, max: 1 };

export const effortColor: Record<Effort, string> = {
  walk: 'rgba(245,247,246,0.3)',
  easy: 'rgba(199,255,50,0.34)',
  steady: 'rgba(199,255,50,0.62)',
  hard: cine.lime,
  max: cine.amber,
};

export const effortName: Record<Effort, string> = { walk: 'Walk', easy: 'Easy', steady: 'Steady', hard: 'Hard', max: 'All-out' };

/** The shape of a run: width is time, height is effort. Phases before `activeIndex` dim once done. */
export function EffortGraph({ phases, height = 64, activeIndex }: { phases: WorkoutPhase[]; height?: number; activeIndex?: number }) {
  const dense = phases.length > 24;
  const barHeight = (phase: WorkoutPhase) => Math.max(3, Math.round(height * LEVEL[phase.effort]));
  // Only as tall as the hardest part, so easy runs leave no empty band on top.
  const tallest = Math.max(...phases.map(barHeight));
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Effort graph with ${phases.length} ${phases.length === 1 ? 'part' : 'parts'}`}
      style={[styles.row, { height: tallest, gap: dense ? 1 : 2 }]}
    >
      {phases.map((phase, i) => {
        const past = activeIndex != null && i < activeIndex;
        const current = activeIndex === i;
        return (
          <View
            key={i}
            style={{
              flexGrow: Math.max(1, phase.seconds),
              flexBasis: 0,
              minWidth: 1.5,
              height: barHeight(phase),
              borderRadius: dense ? 1 : 3,
              backgroundColor: current ? cine.ink : effortColor[phase.effort],
              opacity: past ? 0.3 : 1,
            }}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'flex-end', alignSelf: 'stretch' } });

import { motion } from '@formiq/design-tokens';
import { Fragment } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';
import { useTheme } from '../theme';
import type { Chapter } from './narrative';

const settle = LinearTransition.springify().damping(motion.softSpring.damping).stiffness(motion.softSpring.stiffness);

/** Editorial progress: finished chapters are lime stars, the live one opens into a labelled pill. */
export function ChapterRail({
  chapters,
  active,
  step,
  revealAt,
}: {
  chapters: Chapter[];
  active: number;
  step?: { index: number; count: number };
  /** Lights the rail star by star, left to right, starting this many ms after mount. */
  revealAt?: number;
}) {
  const theme = useTheme();
  const current = chapters[active];
  const showTicks = !!step && step.count > 1;
  const reveal = (order: number) => (revealAt === undefined ? undefined : FadeIn.delay(revealAt + order * 70).duration(420));
  const summary = current
    ? `${current.label}, chapter ${active + 1} of ${chapters.length}${showTicks && step ? `, step ${step.index + 1} of ${step.count}` : ''}`
    : '';

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={summary}
      aria-valuemin={1}
      aria-valuemax={chapters.length}
      aria-valuenow={active + 1}
      style={styles.rail}
    >
      {chapters.map((chapter, index) => {
        const isActive = index === active;
        return (
          <Fragment key={chapter.id}>
            {index > 0 ? (
              <Animated.View
                entering={reveal(index * 2 - 1)}
                layout={settle}
                style={[styles.link, { backgroundColor: index <= active ? 'rgba(200,255,50,0.55)' : 'rgba(255,255,255,0.16)' }]}
              />
            ) : null}
            <Animated.View
              entering={reveal(index * 2)}
              layout={settle}
              style={
                isActive
                  ? [styles.pill, { backgroundColor: theme.primary }]
                  : [styles.dot, index < active ? { backgroundColor: theme.primary } : styles.upcoming]
              }
            >
              {isActive ? (
                <>
                  <Text numberOfLines={1} style={[styles.pillText, { color: theme.onPrimary }]}>
                    {chapter.label}
                  </Text>
                  {showTicks && step ? (
                    <View style={styles.ticks}>
                      {Array.from({ length: step.count }, (_, tick) => (
                        <View key={tick} style={[styles.tick, { backgroundColor: tick <= step.index ? theme.onPrimary : 'rgba(10,10,10,0.22)' }]} />
                      ))}
                    </View>
                  ) : null}
                </>
              ) : null}
            </Animated.View>
          </Fragment>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  rail: { flexDirection: 'row', alignItems: 'center', maxWidth: 320, width: '100%' },
  link: { flex: 1, minWidth: 6, height: 1, marginHorizontal: 4 },
  dot: { width: 7, height: 7, borderRadius: 4, overflow: 'hidden' },
  upcoming: { borderWidth: 1.2, borderColor: 'rgba(255,255,255,0.45)' },
  pill: {
    height: 26,
    borderRadius: 13,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    overflow: 'hidden',
  },
  pillText: { fontSize: 10.5, fontWeight: '800', letterSpacing: 1.3, textTransform: 'uppercase' },
  ticks: { flexDirection: 'row', gap: 3 },
  tick: { width: 4, height: 4, borderRadius: 2 },
});

import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { getCoachMemoryByKey, saveProfile } from '@/src/data/db';
import { applyIntakeBrief, INTAKE_BRIEF_KEY } from '@/src/data/intakeBrief';
import { useApp } from '@/src/state/app';
import { Stage, StageCTA, energyEstimate, intake, leaveStage, storyOf } from '@/src/ui/cinematic';
import { useTheme } from '@/src/ui/theme';

const LINES = [
  'Reading your goals',
  'Placing training days',
  'Setting meals around how you eat',
  'Saving this for your coach',
];

const STEP_MS = 620;

export default function BuildingPlan() {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const { db, account, profile, refresh } = useApp();
  const [brief, setBrief] = useState('');
  const [ready, setReady] = useState(false);
  const [visible, setVisible] = useState(1);
  const shown = reduceMotion ? LINES.length : visible;
  const story = { ...storyOf(profile, account), brief };
  const omit = energyEstimate(profile)?.status === 'estimate' ? [] : (['energy'] as const);
  const { chapter, step } = intake.position('building', [...omit]);

  useEffect(() => {
    let cancelled = false;

    async function prepare() {
      if (!db || !account || !profile) return;
      try {
        const note = (await getCoachMemoryByKey(db, account.id, INTAKE_BRIEF_KEY)) ?? '';
        if (cancelled) return;
        setBrief(note);
        if (!note) return;
        const next = applyIntakeBrief(profile, note);
        const changed =
          next.dietPattern !== profile.dietPattern ||
          next.allergens.join() !== profile.allergens.join() ||
          next.limitationTags.join() !== profile.limitationTags.join();
        if (!changed) return;
        await saveProfile(db, next);
        await refresh();
      } finally {
        if (!cancelled) setReady(true);
      }
    }

    void prepare();
    return () => {
      cancelled = true;
    };
  }, [account, db, profile, refresh]);

  useEffect(() => {
    if (!ready) return;
    if (reduceMotion) {
      const done = setTimeout(() => router.replace('/(onboarding)/plan'), 400);
      return () => clearTimeout(done);
    }

    const timers = LINES.map((_, index) =>
      setTimeout(() => setVisible(index + 1), index * STEP_MS),
    );
    const done = setTimeout(() => router.replace('/(onboarding)/plan'), LINES.length * STEP_MS + 280);
    return () => {
      timers.forEach(clearTimeout);
      clearTimeout(done);
    };
  }, [ready, reduceMotion]);

  return (
    <Stage
      photo={intake.backdrop('building', story)}
      sex={story.sex}
      chapters={intake.chapters}
      active={chapter}
      step={step}
      copy={intake.copy('building', story)}
      echo={intake.echo('building', story)}
      onBack={leaveStage}
      chapterCard={false}
      footer={<StageCTA id="building" {...intake.cta('building', story)} onPress={() => undefined} disabled />}
    >
      <View style={styles.list}>
        {LINES.slice(0, shown).map((line, index) => (
          <Animated.View
            key={line}
            entering={reduceMotion ? undefined : FadeIn.duration(280)}
            style={styles.line}
          >
            <View style={[styles.dot, { backgroundColor: index === shown - 1 ? theme.primary : 'rgba(255,255,255,0.35)' }]} />
            <Text style={[styles.label, index === shown - 1 ? { color: '#FFFFFF' } : null]}>{line}</Text>
          </Animated.View>
        ))}
      </View>
    </Stage>
  );
}

const styles = StyleSheet.create({
  list: { gap: 14, marginTop: 8, marginBottom: 12 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  label: { color: 'rgba(255,255,255,0.62)', fontSize: 16, fontWeight: '700', letterSpacing: -0.2 },
});

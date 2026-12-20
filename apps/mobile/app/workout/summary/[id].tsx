import { displayWeight, sessionVolumeKg } from '@flex/fitness-engine';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { AchievementBadge } from '@/src/brand';
import { getSession, sessionRecords, type SessionRecord } from '@/src/data/db';
import { formatShortDate, todayISO } from '@/src/data/dates';
import { consumeCelebrations, UnlockCelebration, type UnlockResult } from '@/src/gamification';
import { useApp } from '@/src/state/app';
import { Button, Card, Metric, Screen, Section } from '@/src/ui/kit';
import { PressScale, StaggerItem } from '@/src/ui/motion';
import { sessionStill } from '@/src/ui/photos';
import { useTheme } from '@/src/ui/theme';

type NewRecord = Awaited<ReturnType<typeof sessionRecords>>[number];

export default function Summary() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, account, profile } = useApp();
  const unit = (profile?.weightUnit ?? (profile?.unitSystem === 'imperial' ? 'lb' : 'kg')) === 'lb' ? 'imperial' : 'metric';
  const unitLabel = unit === 'imperial' ? 'lb' : 'kg';
  const [session, setSession] = useState<SessionRecord | null>(null);
  const [records, setRecords] = useState<NewRecord[]>([]);
  const [unlocks, setUnlocks] = useState<UnlockResult[]>([]);
  const [showCelebration, setShowCelebration] = useState(false);

  useEffect(() => {
    if (!db || !account || !id) return;
    void getSession(db, String(id)).then(async (loaded) => {
      setSession(loaded);
      if (loaded) setRecords(await sessionRecords(db, loaded, account.id));
    });
  }, [db, account, id]);

  useEffect(() => {
    if (!db || !account) return;
    // The numbers land before the badge covers them.
    const timer = setTimeout(() => {
      void consumeCelebrations(db, account.id).then((rows) => {
        if (rows.length === 0) return;
        setUnlocks(rows);
        setShowCelebration(true);
      });
    }, 1100);
    return () => clearTimeout(timer);
  }, [db, account]);

  const worked = session?.exercises.map((exercise) => ({ exercise, done: exercise.sets.filter((set) => set.completedAt) })).filter((row) => row.done.length) ?? [];
  const sets = worked.flatMap((row) => row.done.map((set) => ({ weightKg: set.weightKg ?? 0, reps: set.reps ?? 0, isWarmup: false })));
  const volume = sessionVolumeKg(sets);
  const minutes = session?.finishedAt ? Math.max(1, Math.round((Date.parse(session.finishedAt) - Date.parse(session.startedAt)) / 60_000)) : null;

  return (
    <Screen footer={<Button label="Done" onPress={() => router.replace(session && session.localDate < todayISO() ? `/(tabs)/train?date=${session.localDate}` : '/(tabs)/today')} />}>
      {session ? (
        <>
          <StaggerItem index={0}>
            <View style={styles.hero}>
              <Animated.View entering={FadeIn.duration(700)} style={styles.photoPane}>
                <Image
                  source={sessionStill(session.label, session.exercises.map((exercise) => exercise.exerciseId), profile?.sex)}
                  style={styles.photo}
                  resizeMode="contain"
                  accessibilityIgnoresInvertColors
                />
              </Animated.View>
              <View style={styles.heroCopy}>
                <Text style={[styles.kicker, { color: theme.primary }]}>Workout saved</Text>
                <Text accessibilityRole="header" style={[styles.title, { color: theme.ink }]} numberOfLines={3}>
                  {session.label}
                </Text>
                <Text style={{ color: theme.muted, marginTop: 6 }}>{formatShortDate(session.localDate)}</Text>
              </View>
            </View>
          </StaggerItem>

          <View style={styles.metrics}>
            <Metric index={1} accent label={sets.length === 1 ? 'Set' : 'Sets'} value={String(sets.length)} detail="" />
            <Metric index={2} label="Volume" value={Math.round(displayWeight(volume, unit)).toLocaleString('en-US')} detail={unitLabel} />
            {minutes ? <Metric index={3} label="Time" value={minutes < 600 ? String(minutes) : '—'} detail="min" /> : null}
          </View>

          {records.length ? (
            <>
              <Section title={records.length === 1 ? 'New record' : 'New records'} action="All" onAction={() => router.push('/workout/records')} />
              {records.map((record, index) => (
                <Card key={`${record.exerciseId}-${record.reps}`} index={4 + index} style={styles.record}>
                  <Text style={{ color: theme.ink, fontWeight: '800', flex: 1 }}>
                    {record.name} · {record.reps} reps
                  </Text>
                  <Text style={{ color: theme.primary, fontSize: 20, fontWeight: '900', fontStyle: 'italic' }}>
                    {displayWeight(record.weightKg, unit)} {unitLabel}
                  </Text>
                </Card>
              ))}
            </>
          ) : null}

          {worked.length ? <Section title="What you did" /> : null}
          {worked.map(({ exercise, done }, index) => (
            <PressScale key={exercise.id} accessibilityRole="button" accessibilityHint="Opens the exercise" onPress={() => router.push(`/exercise/${exercise.exerciseId}`)}>
              <Card index={5 + index}>
                <Text style={{ color: theme.ink, fontWeight: '700' }}>{exercise.name}</Text>
                <Text style={{ color: theme.muted, marginTop: 4, lineHeight: 20 }}>
                  {done
                    .map((set) => {
                      const effort = exercise.measure === 'seconds' ? `${set.reps ?? 0}s` : `${set.reps ?? 0}`;
                      return set.weightKg ? `${displayWeight(set.weightKg, unit)} ${unitLabel} × ${effort}` : exercise.measure === 'seconds' ? effort : `${effort} reps`;
                    })
                    .join('  ·  ')}
                </Text>
              </Card>
            </PressScale>
          ))}
        </>
      ) : null}

      {unlocks.length > 0 ? (
        <Card index={1}>
          <Text style={[styles.kicker, { color: theme.primary }]}>New badges</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 12 }}>
            {unlocks.map((unlock) => (
              <AchievementBadge key={unlock.id} id={unlock.id} unlocked title={unlock.title} size="compact" />
            ))}
          </View>
          <Button label="See all achievements" variant="soft" onPress={() => router.push('/achievements')} />
        </Card>
      ) : null}

      <Button label="View history" variant="soft" onPress={() => router.push('/workout/history')} />

      <UnlockCelebration unlocks={unlocks} visible={showCelebration} onDismiss={() => setShowCelebration(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { height: 230, borderRadius: 28, overflow: 'hidden', marginBottom: 12, backgroundColor: '#050708' },
  photoPane: { position: 'absolute', top: 0, right: 0, bottom: 0, width: 172 },
  photo: { width: '100%', height: '100%' },
  heroCopy: { flex: 1, width: '58%', padding: 20, justifyContent: 'flex-end' },
  kicker: { fontSize: 12, fontWeight: '800', letterSpacing: 1.2, textTransform: 'uppercase', marginBottom: 6 },
  title: { fontSize: 28, lineHeight: 32, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.9 },
  metrics: { flexDirection: 'row', gap: 10, marginBottom: 4 },
  record: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});

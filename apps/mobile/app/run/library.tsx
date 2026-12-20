import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { runStill } from '@/src/run/assets';
import type { RunKind } from '@/src/run/types';
import { RUN_GROUPS, runTypeById, runTypesFor } from '@/src/run/workouts/catalog';
import { buildWorkout, workoutSeconds } from '@/src/run/workouts/engine';
import { isBeginner, recommendRun } from '@/src/run/workouts/recommend';
import type { RunGroupId, RunType } from '@/src/run/workouts/types';
import { useRunner } from '@/src/run/workouts/useRunner';
import { useApp } from '@/src/state/app';
import { HeroCard } from '@/src/ui/HeroCard';
import { Chip, Icon, Screen, Section, StackHeader } from '@/src/ui/kit';
import { PressScale, StaggerItem } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';

/** Every run FLEX can coach for the chosen place: one pick, then one goal at a time. */
export default function RunLibrary() {
  const theme = useTheme();
  const { profile } = useApp();
  const params = useLocalSearchParams<{ kind?: string }>();
  const kind: RunKind = params.kind === 'indoor' ? 'indoor' : 'outdoor';
  const { runner, runs, now } = useRunner();
  const beginner = isBeginner(runner);
  const pick = useMemo(() => recommendRun(runner, runs, kind, now), [runner, runs, kind, now]);
  const picked = runTypeById(pick.typeId)!;
  const types = useMemo(() => runTypesFor(kind), [kind]);
  // Opens on the goal the pick belongs to, until another goal is tapped.
  const [chosen, setChosen] = useState<RunGroupId | null>(null);
  const group = chosen ?? picked.group;

  const minutesOf = (type: RunType) => Math.round(workoutSeconds(buildWorkout(type, 'standard', { beginner })) / 60);
  const open = (type: RunType) => router.push({ pathname: '/run/workout', params: { type: type.id, kind } });

  return (
    <Screen>
      <StackHeader title={kind === 'indoor' ? 'Indoor run' : 'Outdoor run'} />

      <StaggerItem index={0}>
        <HeroCard
          title={picked.name}
          subtitle={pick.reason}
          minutes={minutesOf(picked)}
          level="Picked for you"
          levelIcon="bolt"
          image={runStill(picked, kind, profile?.sex)}
          onPress={() => open(picked)}
        />
      </StaggerItem>

      <StaggerItem index={1}>
        <RunRow
          lead={<Icon name="play" color={theme.primary} size={24} />}
          title="Free run"
          detail="Just run, no plan"
          onPress={() => router.push({ pathname: '/run/setup', params: kind === 'indoor' ? { kind: 'indoor' } : {} })}
        />
      </StaggerItem>

      <Section title="Choose a goal" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips} contentContainerStyle={styles.chipsInner}>
        {RUN_GROUPS.map((item) => (
          <Chip key={item.id} label={item.chip} selected={item.id === group} onPress={() => setChosen(item.id)} />
        ))}
      </ScrollView>

      {/* The pick above is not listed twice. */}
      {types
        .filter((type) => type.group === group && type.id !== picked.id)
        .map((type, i) => {
          const minutes = minutesOf(type);
          return (
            <StaggerItem key={type.id} index={2 + i}>
              <RunRow
                lead={
                  <>
                    <Text style={[styles.minutes, { color: theme.ink }]}>{minutes}</Text>
                    <Text style={[styles.min, { color: theme.muted }]}>min</Text>
                  </>
                }
                title={type.name}
                detail={type.tagline}
                accessibilityLabel={`${type.name}, ${minutes} minutes. ${type.tagline}`}
                onPress={() => open(type)}
              />
            </StaggerItem>
          );
        })}
    </Screen>
  );
}

function RunRow({
  lead,
  title,
  detail,
  accessibilityLabel,
  onPress,
}: {
  lead: React.ReactNode;
  title: string;
  detail: string;
  accessibilityLabel?: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <PressScale accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} style={[styles.row, { backgroundColor: theme.card }]}>
      <View style={[styles.lead, { backgroundColor: theme.cardMuted }]}>{lead}</View>
      <View style={styles.copy}>
        <Text style={[styles.name, { color: theme.ink }]} numberOfLines={1}>{title}</Text>
        <Text style={[styles.detail, { color: theme.muted }]} numberOfLines={2}>{detail}</Text>
      </View>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  chips: { width: '100%' },
  chipsInner: { paddingBottom: 14, paddingRight: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: 28, marginBottom: 12 },
  lead: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  minutes: { fontSize: 22, lineHeight: 25, fontWeight: '900', fontVariant: ['tabular-nums'] },
  min: { fontSize: 12, fontWeight: '700' },
  copy: { flex: 1, minWidth: 0, paddingRight: 6 },
  name: { fontSize: 17, fontWeight: '800' },
  detail: { marginTop: 3, fontSize: 13, lineHeight: 18 },
});

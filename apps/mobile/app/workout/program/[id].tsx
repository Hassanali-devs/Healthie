import { exerciseById, lowImpactProgram, programById } from '@flex/fitness-engine';
import { router, useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { todayISO } from '@/src/data/dates';
import { useApp } from '@/src/state/app';
import { useBodyCare } from '@/src/state/useBodyCare';
import { HeroCard } from '@/src/ui/HeroCard';
import { Button, Icon, Screen, Section, StackHeader, Title } from '@/src/ui/kit';
import { StaggerItem } from '@/src/ui/motion';
import { programStill } from '@/src/ui/photos';
import { useResponsive } from '@/src/ui/responsive';
import { useTheme } from '@/src/ui/theme';
import { ExercisePreviewCard, startWorkout } from '@/src/ui/workout';

export default function ProgramDetail() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, account, profile } = useApp();
  const care = useBodyCare();
  const base = id ? programById(id) : undefined;
  // Steer, don't lock: for a gentle start, jumping moves open already swapped for low-impact ones.
  const fitted = base && care?.lowImpact ? lowImpactProgram(base, profile?.limitationTags ?? []) : null;
  const program = fitted?.program ?? base;
  const lowImpact = fitted?.swapped ?? false;

  async function start() {
    if (!db || !account || !program || program.exerciseIds.length === 0) return;
    await startWorkout(db, account.id, { label: program.title, exerciseIds: program.exerciseIds, localDate: todayISO() });
  }

  if (!program) {
    return (
      <Screen>
        <StackHeader title="Workout" />
        <Title>That workout was not found.</Title>
        <Button label="See all workouts" onPress={() => router.replace('/(tabs)/train')} />
      </Screen>
    );
  }

  return (
    <Screen footer={<Button label={program.exerciseIds.length ? 'Start workout' : 'No exercises yet'} onPress={start} disabled={!program.exerciseIds.length} />}>
      <StackHeader title="Workout" />

      <StaggerItem index={0}>
        <HeroCard
          title={program.title}
          subtitle={program.subtitle}
          minutes={program.minutes}
          level={program.level}
          image={programStill(program, profile?.sex)}
        />
      </StaggerItem>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 8, width: '100%' }}>
        <MetricTile accent icon={<Icon name="bolt" color={theme.onPrimary} />} value={`${program.estimatedKcal} kcal`} label="About this much burned" />
        <MetricTile icon={<Icon name="clock" color={theme.ink} />} value={`${program.minutes} min`} label="How long" />
      </View>

      <StaggerItem index={2}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 10, width: '100%' }}>
          {lowImpact ? (
            <View style={{ backgroundColor: theme.primary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999 }}>
              <Text style={{ color: theme.onPrimary, fontWeight: '800', fontSize: 12 }}>Low-impact version</Text>
            </View>
          ) : null}
          {[program.intensity, program.focus, ...program.equipment].map((tag) => (
            <View key={tag} style={{ backgroundColor: theme.card, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999 }}>
              <Text style={{ color: theme.ink, fontWeight: '600', fontSize: 12 }}>{tag}</Text>
            </View>
          ))}
        </View>
      </StaggerItem>

      <Section title="Exercises" />

      {program.exerciseIds.map((exerciseId, index) => {
        const exercise = exerciseById(exerciseId);
        if (!exercise) {
          return (
            <StaggerItem key={exerciseId} index={3 + index}>
              <Title>{exerciseId}</Title>
            </StaggerItem>
          );
        }
        return (
          <ExercisePreviewCard
            key={exerciseId}
            exercise={exercise}
            index={3 + index}
            sex={profile?.sex}
            detail={`${exercise.sets} sets · ${exercise.repLow}–${exercise.repHigh} ${exercise.measure} · rest ${exercise.restSeconds}s`}
            onPress={() => router.push(`/exercise/${exerciseId}`)}
          />
        );
      })}
    </Screen>
  );
}

function MetricTile({ value, label, accent, icon }: { value: string; label: string; accent?: boolean; icon: ReactNode }) {
  const theme = useTheme();
  const { dual } = useResponsive();
  return (
    <StaggerItem index={1} style={{ flexGrow: 1, flexBasis: dual ? '46%' : '46%', minWidth: 140, maxWidth: '100%' }}>
      <View style={{ minHeight: 110, borderRadius: 24, backgroundColor: accent ? theme.primary : theme.card, padding: 16, justifyContent: 'space-between', width: '100%' }}>
        {icon}
        <View>
          <Text style={{ color: accent ? theme.onPrimary : theme.ink, fontSize: 24, fontWeight: '900', fontStyle: 'italic' }} numberOfLines={1}>{value}</Text>
          <Text style={{ color: accent ? 'rgba(10,10,10,0.65)' : theme.muted, marginTop: 4 }} numberOfLines={1}>{label}</Text>
        </View>
      </View>
    </StaggerItem>
  );
}

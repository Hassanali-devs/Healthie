import { exerciseById, programById } from '@formiq/fitness-engine';
import { router, useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { getActiveSession, startSession } from '@/src/data/db';
import { todayISO } from '@/src/data/dates';
import { useApp } from '@/src/state/app';
import { HeroCard } from '@/src/ui/HeroCard';
import { Button, Card, Icon, Screen, StackHeader, Title } from '@/src/ui/kit';
import { PressScale, StaggerItem } from '@/src/ui/motion';
import { programPhoto } from '@/src/ui/photos';
import { ResponsiveGrid, useResponsive } from '@/src/ui/responsive';
import { useTheme } from '@/src/ui/theme';

export default function ProgramDetail() {
  const theme = useTheme();
  const { dual } = useResponsive();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, account } = useApp();
  const program = id ? programById(id) : undefined;

  async function start() {
    if (!db || !account || !program || program.exerciseIds.length === 0) return;
    const active = await getActiveSession(db, account.id);
    const session = active ?? (await startSession(db, account.id, program.title, program.exerciseIds, todayISO()));
    router.push(`/workout/active/${session.id}`);
  }

  if (!program) {
    return (
      <Screen>
        <StackHeader title="Program" />
        <Title>That program was not found.</Title>
        <Button label="Browse programs" onPress={() => router.replace('/(tabs)/train')} />
      </Screen>
    );
  }

  return (
    <Screen footer={<Button label={program.exerciseIds.length ? 'Start workout' : 'No exercises yet'} onPress={start} disabled={!program.exerciseIds.length} />}>
      <StackHeader title="Program" />

      <StaggerItem index={0}>
        <HeroCard
          title={program.title}
          subtitle={program.subtitle}
          minutes={program.minutes}
          level={program.level}
          image={programPhoto(program.photoKey)}
        />
      </StaggerItem>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 8, width: '100%' }}>
        <MetricTile accent icon={<Icon name="bolt" color={theme.onPrimary} />} value={`${program.estimatedKcal}kcal`} label="Est. calories" />
        <MetricTile icon={<Icon name="clock" color={theme.ink} />} value={`${program.minutes}min`} label="Duration" />
      </View>

      <StaggerItem index={2}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 10, width: '100%' }}>
          {[program.intensity, program.focus, ...program.equipment].map((tag) => (
            <View key={tag} style={{ backgroundColor: theme.card, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999 }}>
              <Text style={{ color: theme.ink, fontWeight: '600', fontSize: 12 }}>{tag}</Text>
            </View>
          ))}
        </View>
      </StaggerItem>

      <Title subtitle={`${program.seriesCount} series · ${program.exerciseIds.length} exercises`}>{program.title}</Title>

      <ResponsiveGrid>
        {program.exerciseIds.map((exerciseId, index) => {
          const exercise = exerciseById(exerciseId);
          return (
            <StaggerItem key={exerciseId} index={3 + index}>
              <PressScale accessibilityRole="button" onPress={() => router.push(`/exercise/${exerciseId}`)}>
                <Card>
                  <Text style={{ color: theme.ink, fontWeight: '700' }} numberOfLines={2}>{exercise?.name ?? exerciseId}</Text>
                  <Text style={{ color: theme.muted, marginTop: 4 }} numberOfLines={2}>
                    {exercise ? `${exercise.sets} sets · ${exercise.repLow}–${exercise.repHigh} ${exercise.measure} · rest ${exercise.restSeconds}s` : ''}
                  </Text>
                  <Text style={{ color: theme.primary, marginTop: 8, fontWeight: '700' }}>Instructions</Text>
                </Card>
              </PressScale>
            </StaggerItem>
          );
        })}
      </ResponsiveGrid>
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
          <Text style={{ color: accent ? theme.onPrimary : theme.ink, fontSize: 24, fontWeight: '800' }} numberOfLines={1}>{value}</Text>
          <Text style={{ color: accent ? 'rgba(10,10,10,0.65)' : theme.muted, marginTop: 4 }} numberOfLines={1}>{label}</Text>
        </View>
      </View>
    </StaggerItem>
  );
}

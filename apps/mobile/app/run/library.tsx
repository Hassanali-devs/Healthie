import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView } from 'react-native';
import { runPhotosFor } from '@/src/run/assets';
import { PickCard } from '@/src/run/components/PickCard';
import { RunHeroPage } from '@/src/run/components/RunHeroPage';
import { freeRunStill, runStill } from '@/src/run/stills';
import type { RunKind } from '@/src/run/types';
import { RUN_GROUPS, runTypeById, runTypesFor } from '@/src/run/workouts/catalog';
import { buildWorkout, workoutSeconds } from '@/src/run/workouts/engine';
import { isBeginner, recommendRun } from '@/src/run/workouts/recommend';
import type { RunGroupId, RunType } from '@/src/run/workouts/types';
import { useRunner } from '@/src/run/workouts/useRunner';
import { useApp } from '@/src/state/app';
import { RowProgramCard } from '@/src/ui/HeroCard';
import { Chip, Section } from '@/src/ui/kit';
import { StaggerItem } from '@/src/ui/motion';
import { athleteSex } from '@/src/ui/photos';

/** Every run FLEX can coach for the chosen place: one pick, then one goal at a time, then an open run. */
export default function RunLibrary() {
  const { profile } = useApp();
  const params = useLocalSearchParams<{ kind?: string }>();
  const kind: RunKind = params.kind === 'indoor' ? 'indoor' : 'outdoor';
  const indoor = kind === 'indoor';
  const photos = runPhotosFor(profile?.sex);
  // Keeps the face above the title and the hair below the notch; the woman stands lower in her photo.
  const outdoorFocus = athleteSex(profile?.sex) === 'female' ? 0.31 : 0.26;
  const { runner, runs, now } = useRunner();
  const beginner = isBeginner(runner);
  const pick = useMemo(() => recommendRun(runner, runs, kind, now), [runner, runs, kind, now]);
  const picked = runTypeById(pick.typeId)!;
  const types = useMemo(() => runTypesFor(kind), [kind]);
  // Opens on the goal the pick belongs to, until another goal is tapped.
  const [chosen, setChosen] = useState<RunGroupId | null>(null);
  const group = chosen ?? picked.group;
  // The pick has its own card, so it is not listed twice.
  const listed = types.filter((type) => type.group === group && type.id !== picked.id);

  const minutesOf = (type: RunType) => Math.round(workoutSeconds(buildWorkout(type, 'standard', { beginner })) / 60);
  const open = (type: RunType, length?: string) => router.push({ pathname: '/run/workout', params: { type: type.id, kind, ...(length ? { length } : {}) } });

  return (
    <RunHeroPage
      id="library"
      photo={indoor ? photos.runnerIndoor : photos.runnerFront}
      aspect={indoor ? 3 / 4 : 9 / 16}
      focusY={indoor ? 0.3 : outdoorFocus}
      title={indoor ? 'Indoor' : 'Outdoor'}
      subtitle="Pick your run"
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/run'))}
    >
      <StaggerItem index={0}>
        <PickCard
          title={picked.name}
          reason={pick.reason}
          minutes={minutesOf(picked)}
          image={runStill(picked, kind, profile?.sex)}
          onPress={() => open(picked, pick.length)}
        />
      </StaggerItem>

      <Section title="Choose a goal" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ width: '100%' }} contentContainerStyle={{ paddingBottom: 14, paddingRight: 8 }}>
        {RUN_GROUPS.map((item) => (
          <Chip key={item.id} label={item.chip} selected={item.id === group} onPress={() => setChosen(item.id)} />
        ))}
      </ScrollView>

      {listed.map((type, i) => (
        <StaggerItem key={type.id} index={1 + i}>
          <RowProgramCard
            title={type.name}
            subtitle={type.tagline}
            intensity={`${minutesOf(type)} min`}
            image={runStill(type, kind, profile?.sex)}
            onPress={() => open(type)}
            light={i % 2 === 1}
          />
        </StaggerItem>
      ))}

      <Section title="Or just run" />
      <StaggerItem index={1 + listed.length}>
        <RowProgramCard
          title="Free run"
          subtitle="Go at your own pace, or set a distance"
          intensity="No plan"
          image={freeRunStill([picked.id, ...listed.map((type) => type.id)], profile?.sex)}
          onPress={() => router.push({ pathname: '/run/setup', params: indoor ? { kind: 'indoor' } : {} })}
        />
      </StaggerItem>
    </RunHeroPage>
  );
}

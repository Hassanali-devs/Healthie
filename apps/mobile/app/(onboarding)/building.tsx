import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { getCoachMemoryByKey, saveProfile, type Profile } from '@/src/data/db';
import { firstDietPlan, firstTrainingPlan } from '@/src/data/firstWeek';
import { applyIntakeBrief, INTAKE_BRIEF_KEY } from '@/src/data/intakeBrief';
import { useApp } from '@/src/state/app';
import {
  AssemblyExit,
  AssemblyScene,
  AssemblyWeek,
  MirrorCopy,
  STRIP_HEIGHT,
  Stage,
  StageLink,
  assemblyCopy,
  assemblyDays,
  assemblyTimeline,
  callName,
  energyEstimate,
  intake,
  leaveStage,
  platePhoto,
  storyOf,
  useAssembly,
  useAssemblyCopyHeight,
  type AssemblyAct,
  type AssemblyShot,
} from '@/src/ui/cinematic';
import { exerciseVideo, pickFittingStill, stillSource } from '@/src/ui/photos';
import { stillFocus } from '@/src/ui/stillFocus';

/** The answers as they stood when building started. Held still, so a background refresh can't restart the scene. */
type Ready = { profile: Profile; brief: string };

export default function BuildingPlan() {
  const { db, account, profile, refresh } = useApp();
  const [ready, setReady] = useState<Ready | null>(null);
  const left = useRef(false);
  const copyHeight = useAssemblyCopyHeight();
  const story = { ...storyOf(ready?.profile ?? profile, account), brief: ready?.brief ?? '' };
  const omit = energyEstimate(profile)?.status === 'estimate' ? [] : (['energy'] as const);
  const { chapter, step } = intake.position('building', [...omit]);

  const open = useCallback((carry = false) => {
    if (left.current) return;
    left.current = true;
    router.replace(carry ? { pathname: '/(onboarding)/plan', params: { carry: '1' } } : '/(onboarding)/plan');
  }, []);

  useEffect(() => {
    if (ready || !db || !account || !profile) return;
    let cancelled = false;

    async function prepare(current: Profile) {
      let next = current;
      let note = '';
      try {
        note = (await getCoachMemoryByKey(db!, account!.id, INTAKE_BRIEF_KEY)) ?? '';
        if (cancelled) return;
        const applied = note ? applyIntakeBrief(current, note) : current;
        const changed =
          applied.dietPattern !== current.dietPattern ||
          applied.allergens.join() !== current.allergens.join() ||
          applied.limitationTags.join() !== current.limitationTags.join();
        if (changed) {
          await saveProfile(db!, applied);
          next = applied;
          await refresh();
        }
      } finally {
        if (!cancelled) setReady({ profile: next, brief: note });
      }
    }

    void prepare(profile);
    return () => {
      cancelled = true;
    };
  }, [account, db, profile, ready, refresh]);

  const week = useMemo(() => {
    if (!ready) return null;
    const training = firstTrainingPlan(ready.profile);
    if (!training || typeof training === 'string') return null;
    const facts = intake.facts({ ...storyOf(ready.profile), brief: ready.brief });
    const days = assemblyDays(training, firstDietPlan(ready.profile, training));
    return { training, facts, days, timeline: assemblyTimeline(facts.length, days) };
  }, [ready]);

  // No week to show: the plan screen says why and how to fix it.
  useEffect(() => {
    if (ready && !week) open();
  }, [ready, week, open]);

  const still = useReducedMotion();
  const { clock, act } = useAssembly(week?.timeline ?? null, () => open(!still));

  const shots = useMemo((): Record<AssemblyAct, AssemblyShot> | null => {
    if (!week || !ready) return null;
    const { sex, goal, allergens, dietPattern } = ready.profile;
    const shot = (key: string): AssemblyShot => {
      const source = stillSource(key, sex);
      return { source, focusY: stillFocus(source) };
    };
    const session = week.training.days.find((day) => day.kind !== 'rest');
    const move = session ? pickFittingStill(session.label, session.exerciseIds) : null;
    const goalStill = shot(intake.backdrop('week', storyOf(ready.profile)));
    return {
      reading: shot('coach_hd'),
      training: move ? { ...shot(move), video: exerciseVideo(move, sex) } : goalStill,
      meals: shot(/vegetarian|vegan/i.test(dietPattern) ? 'salad_hd' : platePhoto(goal, allergens)),
      // Pinned to its top edge, the way the plan screen frames it.
      ready: { source: goalStill.source, top: true },
    };
  }, [week, ready]);

  return (
    <Stage
      backdrop={(frame) =>
        week && shots ? (
          <AssemblyScene clock={clock} timeline={week.timeline} frame={frame} act={act} still={still} facts={week.facts} shots={shots} />
        ) : null
      }
      chapters={intake.chapters}
      active={chapter}
      step={step}
      onBack={leaveStage}
      footer={
        <AssemblyExit clock={clock} timeline={week?.timeline ?? null}>
          <StageLink label="Skip to my week" onPress={() => open()} />
        </AssemblyExit>
      }
    >
      <AssemblyExit clock={clock} timeline={week?.timeline ?? null}>
        <View style={{ height: copyHeight }}>
          <MirrorCopy copy={assemblyCopy(act, { call: callName(story), brief: story.brief, allergens: story.allergens }, week?.training ?? null)} />
        </View>
        <View style={styles.week}>{week ? <AssemblyWeek clock={clock} timeline={week.timeline} days={week.days} /> : null}</View>
      </AssemblyExit>
    </Stage>
  );
}

const styles = StyleSheet.create({
  week: { height: STRIP_HEIGHT },
});

import { buildWeeklyDietPlan, fuelFocusForJourneyWeek, journeyById, recommendedJourneys } from '@flex/fitness-engine';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import {
  acceptDietPlan,
  enrollInJourney,
  getCurrentDietPlan,
  getCurrentPlan,
  getTargets,
} from '@/src/data/db';
import { currentWeek } from '@/src/data/dates';
import { useApp } from '@/src/state/app';
import { FinePrint, Stage, StageCTA, intake, leaveStage, storyOf } from '@/src/ui/cinematic';
import { LivingPhoto } from '@/src/ui/media';
import { hasExercisePhoto, journeyStill } from '@/src/ui/photos';
import { useTheme } from '@/src/ui/theme';

/**
 * Soft handoff after the weekly plan — offers a recommended multi-week journey.
 * Does not replace the adaptive weekly plan; Skip goes straight to Today.
 */
export default function JourneyOfferScreen() {
  const theme = useTheme();
  const { db, account, profile, refresh } = useApp();
  const [busy, setBusy] = useState(false);
  const story = storyOf(profile, account);
  const { chapter, step } = intake.position('week');

  const pick = useMemo(
    () =>
      recommendedJourneys(
        { goal: profile?.goal, conditionIds: profile?.conditionIds },
        1,
      )[0],
    [profile?.goal, profile?.conditionIds],
  );

  useEffect(() => {
    if (!pick) router.replace('/(tabs)/coach');
  }, [pick]);

  async function startJourney() {
    if (!db || !account || !pick || busy) {
      router.replace('/(tabs)/coach');
      return;
    }
    setBusy(true);
    try {
      await enrollInJourney(db, account.id, pick.id);
      const journey = journeyById(pick.id);
      const [training, targets, existingDiet] = await Promise.all([
        getCurrentPlan(db, account.id),
        getTargets(db, account.id),
        getCurrentDietPlan(db, account.id),
      ]);
      if (profile && (existingDiet || training)) {
        const week = currentWeek();
        const diet = buildWeeklyDietPlan({
          allergens: profile.allergens,
          dietPattern: profile.dietPattern,
          goal: profile.goal ?? 'fitness',
          conditionIds: profile.conditionIds,
          targetKcal: targets?.kcal ?? null,
          proteinG: targets?.proteinG ?? null,
          hideCalories: !!(profile.hideCalorieTargets || targets?.hideCalories),
          trainingPlan: training?.plan ?? null,
          journeyId: pick.id,
          fuelFocus: journey ? fuelFocusForJourneyWeek(journey, 1) : null,
          weekKey: `${week.from}_${week.to}`,
          mealsPerDay: 4,
        });
        await acceptDietPlan(
          db,
          account.id,
          diet,
          `Diet plan refreshed for journey “${pick.title}”. Coach will hold the new fuel focus.`,
        );
      }
      await refresh();
      router.replace(`/workout/journey/${pick.id}`);
    } finally {
      setBusy(false);
    }
  }

  function skip() {
    router.replace('/(tabs)/coach');
  }

  if (!pick) return null;

  return (
    <Stage
      photo={intake.backdrop('week', story)}
      poster={hasExercisePhoto(intake.backdrop('week', story))}
      sex={story.sex}
      chapters={intake.chapters}
      active={chapter}
      step={step}
      copy={{
        key: 'journey-offer',
        eyebrow: 'Optional · Journey',
        title: 'Want a featured track?',
        subtitle: 'Browse later in Train anytime.',
      }}
      onBack={leaveStage}
      chapterCard={false}
      footer={
        <View style={{ gap: 10, width: '100%' }}>
          <StageCTA
            id="journey-start"
            label={busy ? 'Starting…' : `Start ${pick.title}`}
            onPress={startJourney}
            disabled={busy}
          />
          <StageCTA id="journey-skip" label="Skip for now" tone="skip" onPress={skip} disabled={busy} />
        </View>
      }
    >
      <View
        style={{
          backgroundColor: theme.card,
          borderRadius: 28,
          overflow: 'hidden',
          marginBottom: 14,
          width: '100%',
        }}
      >
        <LivingPhoto source={journeyStill(pick)} style={{ width: '100%', height: 160 }} intensity={0.7} />
        <View style={{ padding: 16 }}>
          <Text style={{ color: theme.ink, fontSize: 20, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.4 }}>{pick.title}</Text>
          <Text style={{ color: theme.ink, marginTop: 8, fontSize: 13, fontWeight: '600' }}>
            {pick.durationWeeks} weeks · {pick.minutesPerSession} min · {pick.level}
          </Text>
        </View>
      </View>
      <FinePrint>Lifestyle coaching only — not a diagnosis or treatment. Your weekly plan stays either way.</FinePrint>
    </Stage>
  );
}

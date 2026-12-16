import { recommendedJourneys } from '@flex/fitness-engine';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { enrollInJourney } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { FinePrint, Stage, StageCTA, intake, leaveStage, storyOf } from '@/src/ui/cinematic';
import { LivingPhoto } from '@/src/ui/media';
import { journeyStill } from '@/src/ui/photos';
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
    if (!pick) router.replace('/(tabs)/today');
  }, [pick]);

  async function startJourney() {
    if (!db || !account || !pick || busy) {
      router.replace('/(tabs)/today');
      return;
    }
    setBusy(true);
    try {
      await enrollInJourney(db, account.id, pick.id);
      await refresh();
      router.replace(`/workout/journey/${pick.id}`);
    } finally {
      setBusy(false);
    }
  }

  function skip() {
    router.replace('/(tabs)/today');
  }

  if (!pick) return null;

  return (
    <Stage
      photo={intake.backdrop('week', story)}
      chapters={intake.chapters}
      active={chapter}
      step={step}
      copy={{
        key: 'journey-offer',
        eyebrow: 'Optional · Journey',
        title: 'Want a featured track?',
        subtitle: 'Your weekly plan is saved. Add a multi-week journey for structure — or skip and browse later in Train.',
      }}
      echo={intake.echo('week', story)}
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
          <Text style={{ color: theme.ink, fontSize: 20, fontWeight: '800', letterSpacing: -0.4 }}>{pick.title}</Text>
          <Text style={{ color: theme.muted, marginTop: 6, fontSize: 14, lineHeight: 20 }}>{pick.subtitle}</Text>
          <Text style={{ color: theme.ink, marginTop: 10, fontSize: 13, fontWeight: '600' }}>
            {pick.durationWeeks} weeks · {pick.minutesPerSession} min sessions · {pick.level}
          </Text>
        </View>
      </View>
      <FinePrint title="Lifestyle coaching only">
        Journeys guide training and fuel habits. They do not diagnose, treat, or replace your clinician. Your weekly plan stays active either way.
      </FinePrint>
    </Stage>
  );
}

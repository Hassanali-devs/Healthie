import { buildWeeklyInsight, energyBalance, runCount, sumNutrients, trainingTally, weekOf, weeklyHealthReview } from '@flex/fitness-engine';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import {
  averageDailySteps,
  averageSleepHoursWithSource,
  countCheckIns,
  countGlucoseLogs,
  countMedCheckIns,
  getTargets,
  listMeals,
} from '@/src/data/db';
import { loadTrainingCalendar } from '@/src/data/calendar';
import { currentWeek, readableWeekKeys } from '@/src/data/dates';
import { markWeeklyReportViewed } from '@/src/gamification';
import { hasRequestedHealthAccess, runHealthSync } from '@/src/health/sync';
import { useApp } from '@/src/state/app';
import { Button, Card, Screen, StackHeader, Title } from '@/src/ui/kit';
import { SceneBanner } from '@/src/ui/media';
import { PressScale, StaggerItem } from '@/src/ui/motion';
import { athleteSex } from '@/src/ui/photos';
import { progressPhotos } from '@/src/ui/progress/progressPhotos';
import { useTheme } from '@/src/ui/theme';

export default function Weekly() {
  const theme = useTheme();
  const { db, account, profile } = useApp();
  const week = currentWeek();
  const [body, setBody] = useState<ReturnType<typeof buildWeeklyInsight> | null>(null);
  const [runs, setRuns] = useState(0);
  const [review, setReview] = useState<ReturnType<typeof weeklyHealthReview> | null>(null);

  const load = useCallback(() => {
    if (!db || !account) return;
    Promise.all([
      loadTrainingCalendar(db, account.id),
      listMeals(db, account.id, week.from, week.to),
      countCheckIns(db, account.id, week.from, week.to),
      getTargets(db, account.id),
      averageSleepHoursWithSource(db, account.id, week.from, week.to),
      countMedCheckIns(db, account.id, week.from, week.to),
      countGlucoseLogs(db, account.id, week.from, week.to),
      averageDailySteps(db, account.id, week.from, week.to),
    ]).then(([calendar, meals, checkIns, targets, sleep, medCheckIns, glucoseLogs, stepAvg]) => {
      const days = new Set(meals.map((meal) => meal.localDate));
      const training = trainingTally(calendar, weekOf(week.from));
      setRuns(training.runs);
      const insight = buildWeeklyInsight({
        from: week.from,
        to: week.to,
        plannedSessions: training.planned,
        completedSessions: training.workouts,
        mealDaysLogged: days.size,
        daysInRange: 7,
        checkIns,
        sleepHours: sleep.average,
        sleepSource: sleep.source,
        steps: stepAvg.average,
        stepsSource: stepAvg.source,
      });
      setBody(insight);
      const totals = sumNutrients(meals.map((meal) => ({ kcal: meal.kcal, proteinG: meal.proteinG, carbsG: meal.carbsG, fatG: meal.fatG })));
      const avgKcal = days.size ? totals.kcal / Math.max(days.size, 1) : null;
      const balance = energyBalance({
        loggedKcal: avgKcal ?? 0,
        targetKcal: targets?.kcal ?? null,
        hideCalories: profile?.hideCalorieTargets || targets?.hideCalories,
        mealsLogged: meals.length,
      });
      setReview(
        weeklyHealthReview({
          completedSessions: training.workouts,
          plannedSessions: training.planned,
          runs: training.runs,
          mealDaysLogged: days.size,
          daysInRange: 7,
          conditionIds: profile?.conditionIds,
          avgKcal: balance.status === 'hidden' ? null : avgKcal,
          targetKcal: targets?.kcal ?? null,
          avgSleepHours: sleep.average,
          medCheckIns,
          glucoseLogs,
        }),
      );
    });
  }, [db, account, profile?.conditionIds, profile?.hideCalorieTargets, week.from, week.to]);

  useFocusEffect(
    useCallback(() => {
      if (!db || !account) {
        load();
        return;
      }
      void (async () => {
        if (await hasRequestedHealthAccess(db, account.id)) {
          await runHealthSync(db, account.id);
        }
        load();
        void markWeeklyReportViewed(db, account.id, `${week.from}_${week.to}`);
      })();
    }, [load, db, account, week.from, week.to]),
  );

  return (
    <Screen>
      <StackHeader title="Weekly insights" />
      <SceneBanner
        source={progressPhotos(profile?.sex).weekly}
        height={200}
        focusY={athleteSex(profile?.sex) === 'female' ? 0.3 : undefined}
        overlay="rgba(0,0,0,0.34)"
        eyebrow="Review"
        title="Health + training week"
        body={readableWeekKeys(`${week.from}_${week.to}`)}
      />
      <Title>This week</Title>

      {review ? (
        <StaggerItem index={1}>
          <View
            style={{
              backgroundColor: theme.primary,
              borderRadius: 28,
              padding: 18,
              marginBottom: 14,
            }}
          >
            <Text style={{ color: 'rgba(10,10,10,0.55)', fontSize: 11, fontWeight: '800', letterSpacing: 1.1 }}>WEEKLY HEALTH REVIEW</Text>
            <Text style={{ color: theme.onPrimary, fontSize: 26, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.6, marginTop: 8 }}>{review.title}</Text>
            <Text style={{ color: 'rgba(10,10,10,0.72)', marginTop: 8, lineHeight: 20 }}>{review.summary}</Text>
            {review.bullets.map((bullet) => (
              <Text key={bullet} style={{ color: theme.onPrimary, marginTop: 10, fontWeight: '600' }}>
                · {bullet}
              </Text>
            ))}
            <PressScale
              accessibilityRole="button"
              onPress={() => router.push(review.ctaHref as never)}
              style={{
                marginTop: 16,
                minHeight: 48,
                borderRadius: 24,
                backgroundColor: '#0A0A0A',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>{review.ctaLabel}</Text>
            </PressScale>
          </View>
        </StaggerItem>
      ) : null}

      {body ? (
        <Card index={2}>
          <Text style={{ color: theme.ink, fontWeight: '700' }}>
            Workouts {body.training.completed} of {body.training.planned}
            {runs ? ` · ${runCount(runs)}` : ''}
          </Text>
          <Text style={{ color: theme.ink, marginTop: 8 }}>
            Meals logged on {body.meals.daysLogged} of {body.meals.days} days
          </Text>
          <Text style={{ color: theme.muted, marginTop: 8 }}>{body.recovery.note}</Text>
          <Text style={{ color: theme.muted, marginTop: 8 }}>
            Steps:{' '}
            {body.activity.steps === null
              ? 'unavailable'
              : `${body.activity.steps.toLocaleString('en-US')}/day avg${body.activity.source ? ` · ${body.activity.source}` : ''}`}
          </Text>
          {body.gaps.map((gap) => (
            <Text key={gap} style={{ color: theme.muted, marginTop: 6 }}>
              {gap}
            </Text>
          ))}
        </Card>
      ) : null}

      {body?.proposal ? (
        <Button
          label={/fuel|meal/i.test(body.proposal.title) ? 'Open coach on fuel' : 'Ask coach to hold the plan'}
          onPress={() => router.push('/(tabs)/coach')}
        />
      ) : (
        <Text style={{ color: theme.muted }}>No gaps flagged from the logs in this range.</Text>
      )}
    </Screen>
  );
}

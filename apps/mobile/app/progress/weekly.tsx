import { buildWeeklyInsight, energyBalance, sumNutrients, weeklyHealthReview } from '@flex/fitness-engine';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import {
  addProposal,
  averageSleepHours,
  countCheckIns,
  countCompletedSessions,
  countGlucoseLogs,
  countMedCheckIns,
  getTargets,
  listMeals,
} from '@/src/data/db';
import { currentWeek } from '@/src/data/dates';
import { markWeeklyReportViewed } from '@/src/gamification';
import { useApp } from '@/src/state/app';
import { Button, Card, Screen, StackHeader, Title } from '@/src/ui/kit';
import { SceneBanner } from '@/src/ui/media';
import { PressScale, StaggerItem } from '@/src/ui/motion';
import { photos } from '@/src/ui/photos';
import { useTheme } from '@/src/ui/theme';

export default function Weekly() {
  const theme = useTheme();
  const { db, account, plan, profile } = useApp();
  const week = currentWeek();
  const [body, setBody] = useState<ReturnType<typeof buildWeeklyInsight> | null>(null);
  const [review, setReview] = useState<ReturnType<typeof weeklyHealthReview> | null>(null);

  const load = useCallback(() => {
    if (!db || !account) return;
    Promise.all([
      countCompletedSessions(db, account.id, week.from, week.to),
      listMeals(db, account.id, week.from, week.to),
      countCheckIns(db, account.id, week.from, week.to),
      getTargets(db, account.id),
      averageSleepHours(db, account.id, week.from, week.to),
      countMedCheckIns(db, account.id, week.from, week.to),
      countGlucoseLogs(db, account.id, week.from, week.to),
    ]).then(([completed, meals, checkIns, targets, avgSleep, medCheckIns, glucoseLogs]) => {
      const days = new Set(meals.map((meal) => meal.localDate));
      const planned = plan?.plan.days.filter((day) => day.kind === 'training').length ?? 0;
      const insight = buildWeeklyInsight({
        from: week.from,
        to: week.to,
        plannedSessions: planned,
        completedSessions: completed,
        mealDaysLogged: days.size,
        daysInRange: 7,
        checkIns,
        sleepHours: avgSleep,
        sleepSource: avgSleep == null ? null : 'manual',
        steps: null,
        stepsSource: null,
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
          completedSessions: completed,
          plannedSessions: planned,
          mealDaysLogged: days.size,
          daysInRange: 7,
          conditionIds: profile?.conditionIds,
          avgKcal: balance.status === 'hidden' ? null : avgKcal,
          targetKcal: targets?.kcal ?? null,
          avgSleepHours: avgSleep,
          medCheckIns,
          glucoseLogs,
        }),
      );
    });
  }, [db, account, plan, profile?.conditionIds, profile?.hideCalorieTargets, week.from, week.to]);

  useFocusEffect(
    useCallback(() => {
      load();
      if (db && account) {
        void markWeeklyReportViewed(db, account.id, `${week.from}_${week.to}`);
      }
    }, [load, db, account, week.from, week.to]),
  );

  return (
    <Screen>
      <StackHeader title="Weekly insights" />
      <SceneBanner
        source={photos.coach_hd}
        height={120}
        eyebrow="Review"
        title="Health + training week"
        body={`${week.from} → ${week.to}`}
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
            <Text style={{ color: theme.onPrimary, fontSize: 26, fontWeight: '800', letterSpacing: -0.6, marginTop: 8 }}>{review.title}</Text>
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
            Training {body.training.completed} of {body.training.planned}
          </Text>
          <Text style={{ color: theme.ink, marginTop: 8 }}>
            Meals logged on {body.meals.daysLogged} of {body.meals.days} days
          </Text>
          <Text style={{ color: theme.muted, marginTop: 8 }}>{body.recovery.note}</Text>
          <Text style={{ color: theme.muted, marginTop: 8 }}>
            Steps: {body.activity.steps === null ? 'unavailable' : body.activity.steps}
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
          label="Review suggestion"
          onPress={async () => {
            if (!db || !account || !body.proposal) return;
            const id = await addProposal(db, account.id, {
              kind: 'weekly',
              title: body.proposal.title,
              rationale: body.proposal.rationale,
              payload: {},
            });
            router.push(`/coach/proposal/${id}`);
          }}
        />
      ) : (
        <Text style={{ color: theme.muted }}>No change is suggested from the logs in this range.</Text>
      )}
    </Screen>
  );
}

import {
  applyDietSlotPatch,
  dietDayForWeekday,
  buildWeeklyDietPlan,
  fuelFocusForJourneyWeek,
  journeyById,
  recipeById,
  scaleRecipe,
  type MealType,
} from '@flex/fitness-engine';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  acceptDietPlan,
  getActiveJourneyEnrollment,
  getCurrentDietPlan,
  getCurrentPlan,
  getTargets,
  logDietSlotAsMeals,
  replaceDietPlanFromPatch,
  syncJourneyEnrollmentWeek,
  type StoredDietPlan,
} from '@/src/data/db';
import { currentWeek, readableWeekKeys, todayISO, weekdayIndex } from '@/src/data/dates';
import { confirmMealPlanWeek } from '@/src/gamification';
import { useApp } from '@/src/state/app';
import { Button, Card, Note, Screen, StackHeader, Title } from '@/src/ui/kit';
import { TypedValue } from '@/src/ui/TypedValue';
import { servingsText } from '@/src/ui/food/foodText';
import { useTheme } from '@/src/ui/theme';

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function roundServings(value: number): number {
  return Math.round(Math.min(2.5, Math.max(0.5, value)) * 100) / 100;
}

export default function MealPlan() {
  const theme = useTheme();
  const { db, account, profile, plan, refresh } = useApp();
  const [stored, setStored] = useState<StoredDietPlan | null>(null);
  const [selectedDay, setSelectedDay] = useState(weekdayIndex(todayISO()));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const week = currentWeek();
  const today = todayISO();

  const load = useCallback(() => {
    if (!db || !account) return;
    getCurrentDietPlan(db, account.id).then(setStored);
  }, [db, account]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const day = useMemo(
    () => (stored ? dietDayForWeekday(stored.plan, selectedDay) : null),
    [selectedDay, stored],
  );

  async function resolveFuelFocus(): Promise<string | null> {
    if (!db || !account) return null;
    const enrollment = await getActiveJourneyEnrollment(db, account.id);
    if (!enrollment) return null;
    const journey = journeyById(enrollment.journeyId);
    if (!journey) return null;
    const synced = await syncJourneyEnrollmentWeek(db, account.id, enrollment.id, journey.durationWeeks);
    const weekNum = synced?.currentWeek ?? enrollment.currentWeek;
    return fuelFocusForJourneyWeek(journey, weekNum);
  }

  async function generateAndAccept() {
    if (!db || !account || !profile) return;
    setBusy(true);
    setMessage(null);
    try {
      const [targets, training, fuelFocus] = await Promise.all([
        getTargets(db, account.id),
        plan ? Promise.resolve(plan) : getCurrentPlan(db, account.id),
        resolveFuelFocus(),
      ]);
      if (!targets?.kcal && !targets?.proteinG && profile.goal !== 'consistency' && !profile.hideCalorieTargets) {
        setMessage('Set nutrition targets first so the diet plan can aim at real numbers.');
        router.push('/nutrition/goals');
        return;
      }
      const enrollment = await getActiveJourneyEnrollment(db, account.id);
      const weekly = buildWeeklyDietPlan({
        allergens: profile.allergens,
        dietPattern: profile.dietPattern,
        goal: profile.goal ?? 'fitness',
        conditionIds: profile.conditionIds,
        targetKcal: targets?.kcal ?? null,
        proteinG: targets?.proteinG ?? null,
        hideCalories: !!(profile.hideCalorieTargets || targets?.hideCalories),
        trainingPlan: training?.plan ?? null,
        journeyId: enrollment?.journeyId ?? null,
        fuelFocus,
        weekKey: `${week.from}_${week.to}`,
        mealsPerDay: 4,
      });
      const next = await acceptDietPlan(db, account.id, weekly);
      await confirmMealPlanWeek(db, account.id, next.weekKey);
      setStored(next);
      await refresh();
      setMessage('Your diet plan is ready. Coach will follow it with you.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not build diet plan.');
    } finally {
      setBusy(false);
    }
  }

  async function logSlot(mealType: MealType, recipeId: string, servings: number) {
    if (!db || !account) return;
    await logDietSlotAsMeals(db, account.id, {
      localDate: today,
      mealType,
      recipeId,
      servings,
    });
    router.push('/nutrition/diary');
  }

  async function adjustServings(mealType: MealType, recipeId: string, nextServings: number) {
    if (!db || !account || !stored) return;
    const servings = roundServings(nextServings);
    if (servings === dietDayForWeekday(stored.plan, selectedDay)?.slots.find((s) => s.mealType === mealType)?.servings) {
      return;
    }
    setBusy(true);
    try {
      const patched = applyDietSlotPatch(stored.plan, {
        weekday: selectedDay,
        mealType,
        recipeId,
        servings,
      });
      const next = await replaceDietPlanFromPatch(
        db,
        account.id,
        patched,
        `Adjusted ${mealType} to ${servingsText(servings)}.`,
      );
      setStored(next);
      await refresh();
      setMessage(`Updated ${mealType} to ${servingsText(servings)}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not adjust servings.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <StackHeader
        title="Diet plan"
        right={
          <Pressable onPress={() => router.push('/nutrition/groceries')}>
            <Text style={{ color: theme.primary, fontWeight: '700' }}>Grocery</Text>
          </Pressable>
        }
      />
      <Title subtitle={stored ? readableWeekKeys(stored.weekKey) : 'No plan accepted yet'}>
        {stored ? 'This week' : 'Get your food plan'}
      </Title>

      {!stored ? (
        <>
          <Note
            title="No plan yet"
            body="Build a week of meals from your targets, allergens and training days. You can swap any meal afterwards."
          />
          <Button label={busy ? 'Building…' : 'Build my diet plan'} onPress={generateAndAccept} disabled={busy} />
          {message ? <Text style={{ color: theme.muted, marginTop: 8 }}>{message}</Text> : null}
        </>
      ) : (
        <>
          {stored.plan.constraints.fuelFocus ? (
            <Text style={{ color: theme.primary, marginBottom: 10, fontWeight: '600' }}>
              Fuel focus · {stored.plan.constraints.fuelFocus}
            </Text>
          ) : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            {DAY_LABELS.map((label, index) => (
              <Pressable
                key={label}
                onPress={() => setSelectedDay(index)}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 999,
                  backgroundColor: selectedDay === index ? theme.primarySoft : theme.card,
                }}
              >
                <Text style={{ color: selectedDay === index ? theme.primary : theme.ink, fontWeight: '700' }}>
                  {label}
                  {stored.plan.days[index]?.kind === 'training' ? ' · T' : ''}
                </Text>
              </Pressable>
            ))}
          </View>

          {day?.slots.map((slot) => {
            const recipe = recipeById(slot.recipeId);
            if (!recipe) return null;
            const scaled = scaleRecipe(recipe, slot.servings);
            const hide = stored.plan.targetsSnapshot.hideCalories;
            return (
              <Card key={`${slot.mealType}-${slot.recipeId}`}>
                <Text style={{ color: theme.primary, fontWeight: '800', fontSize: 12, letterSpacing: 1 }}>
                  {slot.mealType.toUpperCase()}
                </Text>
                <Text style={{ color: theme.ink, fontWeight: '700', marginTop: 6 }}>{recipe.name}</Text>
                <Text style={{ color: theme.muted, marginTop: 4 }}>
                  {hide
                    ? `${Math.round(scaled.nutrients.proteinG)}g protein · ${servingsText(slot.servings)}`
                    : `${scaled.nutrients.kcal} kcal · ${Math.round(scaled.nutrients.proteinG)}g protein · ${servingsText(slot.servings)}`}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10 }}>
                  <Text style={{ color: theme.muted, fontWeight: '600' }}>Servings</Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Decrease servings"
                    disabled={busy || slot.servings <= 0.5}
                    onPress={() => void adjustServings(slot.mealType, slot.recipeId, slot.servings - 0.25)}
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 18,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: theme.primarySoft,
                      opacity: slot.servings <= 0.5 ? 0.4 : 1,
                    }}
                  >
                    <Text style={{ color: theme.primary, fontWeight: '800', fontSize: 18 }}>−</Text>
                  </Pressable>
                  <TypedValue
                    value={slot.servings}
                    display={String(slot.servings)}
                    decimals={2}
                    min={0.5}
                    max={2.5}
                    disabled={busy}
                    onCommit={(next) => void adjustServings(slot.mealType, slot.recipeId, next)}
                    accessibilityLabel={`${recipe.name} servings`}
                    textStyle={{ color: theme.ink, fontWeight: '800', width: 56, textAlign: 'center', fontSize: 16 }}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Increase servings"
                    disabled={busy || slot.servings >= 2.5}
                    onPress={() => void adjustServings(slot.mealType, slot.recipeId, slot.servings + 0.25)}
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 18,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: theme.primarySoft,
                      opacity: slot.servings >= 2.5 ? 0.4 : 1,
                    }}
                  >
                    <Text style={{ color: theme.primary, fontWeight: '800', fontSize: 18 }}>+</Text>
                  </Pressable>
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 10 }}>
                  <Text
                    style={{ color: theme.primary, fontWeight: '700' }}
                    onPress={() => router.push(`/nutrition/recipes/${recipe.id}`)}
                  >
                    Details
                  </Text>
                  <Text
                    style={{ color: theme.primary, fontWeight: '700' }}
                    onPress={() =>
                      router.push({
                        pathname: '/nutrition/meal-plan/swap',
                        params: {
                          weekday: String(selectedDay),
                          mealType: slot.mealType,
                        },
                      })
                    }
                  >
                    Swap
                  </Text>
                  {selectedDay === weekdayIndex(today) ? (
                    <Text
                      style={{ color: theme.primary, fontWeight: '700' }}
                      onPress={() => void logSlot(slot.mealType, slot.recipeId, slot.servings)}
                    >
                      Log as planned
                    </Text>
                  ) : null}
                </View>
              </Card>
            );
          })}

          <Button label={busy ? 'Refreshing…' : 'Regenerate week'} variant="soft" onPress={generateAndAccept} disabled={busy} />
          {message ? <Text style={{ color: theme.muted, marginTop: 8 }}>{message}</Text> : null}
        </>
      )}
    </Screen>
  );
}

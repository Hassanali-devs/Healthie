import {
  applyDietSlotPatch,
  dietDayForWeekday,
  buildWeeklyDietPlan,
  fuelFocusForJourneyWeek,
  journeyById,
  recipeById,
  recipesAllowed,
  scaleRecipe,
  type MealType,
} from '@flex/fitness-engine';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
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
import { cine } from '@/src/run/components/Cinematic';
import { RunHeroPage } from '@/src/run/components/RunHeroPage';
import { useApp } from '@/src/state/app';
import { mealForNow, servingsText } from '@/src/ui/food/foodText';
import { MealAction, MealCard, ServingStepper } from '@/src/ui/food/MealCard';
import { Button, Icon } from '@/src/ui/kit';
import { PressScale, ProgressFill, StaggerItem } from '@/src/ui/motion';
import { athleteSex, pairedPhotos } from '@/src/ui/photos';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const SAMPLE_MEALS: MealType[] = ['Breakfast', 'Lunch', 'Dinner'];

function roundServings(value: number): number {
  return Math.round(Math.min(2.5, Math.max(0.5, value)) * 100) / 100;
}

export default function MealPlan() {
  const { db, account, profile, plan, refresh } = useApp();
  const [stored, setStored] = useState<StoredDietPlan | null | undefined>(undefined);
  // The Plan tab links here with the day it was showing.
  const { date: linked } = useLocalSearchParams<{ date?: string }>();
  const [selectedDay, setSelectedDay] = useState(weekdayIndex(linked ?? todayISO()));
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
      setMessage(null);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not adjust servings.');
    } finally {
      setBusy(false);
    }
  }

  const back = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/fuel');
  };

  const todayIndex = weekdayIndex(today);
  const isToday = selectedDay === todayIndex;
  const firstDate = Number(week.from.slice(8));
  const dateOf = (index: number) => {
    const date = new Date(`${week.from}T00:00:00Z`);
    date.setUTCDate(firstDate + index);
    return date.getUTCDate();
  };
  const hide = stored?.plan.targetsSnapshot.hideCalories ?? false;
  const samples = useMemo(() => {
    const allowed = recipesAllowed(profile?.allergens ?? []);
    const picked: { mealType: MealType; recipe: (typeof allowed)[number] }[] = [];
    for (const mealType of SAMPLE_MEALS) {
      const recipe = allowed.find((item) => item.mealTypes?.includes(mealType) && !picked.some((pick) => pick.recipe.id === item.id));
      if (recipe) picked.push({ mealType, recipe });
    }
    return picked;
  }, [profile?.allergens]);

  return (
    <RunHeroPage
      id="dietPlan"
      photo={pairedPhotos.stage_eating[athleteSex(profile?.sex)]}
      aspect={5 / 6}
      focusY={0.3}
      tall
      title={stored === null ? 'Your food plan' : 'This week'}
      subtitle={stored === null ? 'Meals built from your targets, allergens and training days.' : readableWeekKeys(`${week.from}_${week.to}`)}
      onBack={back}
      right={
        <PressScale accessibilityRole="button" onPress={() => router.push('/nutrition/groceries')} style={styles.groceries}>
          <Text style={styles.groceriesText}>Groceries</Text>
        </PressScale>
      }
      footer={stored === null ? <Button label={busy ? 'Building…' : 'Build my diet plan'} onPress={generateAndAccept} disabled={busy} /> : null}
    >
      {message ? <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text> : null}

      {stored === null ? (
        <>
          <Text style={styles.sampleTitle}>A day could look like this</Text>
          {samples.map(({ mealType, recipe }) => {
            const { nutrients } = scaleRecipe(recipe, 1);
            return (
              <MealCard
                key={recipe.id}
                recipeId={recipe.id}
                name={recipe.name}
                mealType={mealType}
                kcal={profile?.hideCalorieTargets ? null : nutrients.kcal}
                proteinG={nutrients.proteinG}
                onOpen={() => router.push(`/nutrition/recipes/${recipe.id}`)}
              />
            );
          })}
        </>
      ) : null}

      {stored ? (
        <>
          <View style={styles.week}>
            {DAYS.map((label, index) => {
              const selected = selectedDay === index;
              const training = stored.plan.days[index]?.kind === 'training';
              return (
                <PressScale
                  key={label}
                  accessibilityRole="button"
                  accessibilityLabel={`${label} ${dateOf(index)}, ${training ? 'training day' : 'rest day'}${index === todayIndex ? ', today' : ''}`}
                  accessibilityState={{ selected }}
                  sense="select"
                  onPress={() => setSelectedDay(index)}
                  style={[styles.day, index === todayIndex && styles.dayToday, selected && styles.daySelected]}
                >
                  <Text style={[styles.dayName, selected && styles.onLime]}>{label.slice(0, 3)}</Text>
                  <Text style={[styles.dayDate, selected && styles.onLime]}>{dateOf(index)}</Text>
                  <View style={styles.dayMark}>
                    {training ? <Icon name="bolt" color={selected ? '#050708' : cine.lime} size={14} /> : null}
                  </View>
                </PressScale>
              );
            })}
          </View>

          {day ? (
            <View style={styles.summary}>
              <Text style={styles.dayTitle}>{isToday ? 'Today' : DAYS[selectedDay]}</Text>
              <View style={styles.dayKind}>
                {day.kind === 'training' ? <Icon name="bolt" color={cine.lime} size={16} /> : null}
                <Text style={styles.dayKindText}>{day.kind === 'training' ? 'Training day' : 'Rest day'}</Text>
              </View>
              {stored.plan.constraints.fuelFocus ? (
                <Text style={styles.focus}>Fuel focus: {stored.plan.constraints.fuelFocus}</Text>
              ) : null}
              <View style={styles.totals}>
                {hide ? null : <DayTotal value={day.nutrients.kcal} target={stored.plan.targetsSnapshot.kcal} unit="kcal" />}
                <DayTotal value={day.nutrients.proteinG} target={stored.plan.targetsSnapshot.proteinG} unit="g protein" />
              </View>
            </View>
          ) : null}

          {day?.slots.map((slot, index) => {
            const recipe = recipeById(slot.recipeId);
            if (!recipe) return null;
            const { nutrients } = scaleRecipe(recipe, slot.servings);
            return (
              <StaggerItem key={`${selectedDay}-${slot.mealType}-${slot.recipeId}`} index={index}>
                <MealCard
                  recipeId={recipe.id}
                  name={recipe.name}
                  mealType={slot.mealType}
                  kcal={hide ? null : nutrients.kcal}
                  proteinG={nutrients.proteinG}
                  now={isToday && slot.mealType === mealForNow()}
                  onOpen={() => router.push(`/nutrition/recipes/${recipe.id}`)}
                >
                  <ServingStepper
                    value={slot.servings}
                    step={0.25}
                    min={0.5}
                    max={2.5}
                    decimals={2}
                    disabled={busy}
                    label={`${recipe.name} servings`}
                    onChange={(next) => void adjustServings(slot.mealType, slot.recipeId, next)}
                  />
                  <MealAction
                    label="Swap"
                    grow={!isToday}
                    onPress={() =>
                      router.push({
                        pathname: '/nutrition/meal-plan/swap',
                        params: { weekday: String(selectedDay), mealType: slot.mealType },
                      })
                    }
                  />
                  {isToday ? (
                    <MealAction
                      label="Log"
                      accessibilityLabel={`Log ${recipe.name}`}
                      primary={slot.mealType === mealForNow()}
                      grow
                      onPress={() => void logSlot(slot.mealType, slot.recipeId, slot.servings)}
                    />
                  ) : null}
                </MealCard>
              </StaggerItem>
            );
          })}

          <MealAction label={busy ? 'Working…' : 'Build a new week'} disabled={busy} onPress={() => void generateAndAccept()} />
        </>
      ) : null}
    </RunHeroPage>
  );
}

/** What the planned day adds up to, against the daily target when there is one. */
function DayTotal({ value, target, unit }: { value: number; target: number | null; unit: string }) {
  return (
    <View style={styles.total}>
      <Text style={styles.totalValue}>{Math.round(value).toLocaleString('en-US')}</Text>
      <Text style={styles.totalUnit}>{target ? `of ${Math.round(target).toLocaleString('en-US')} ${unit}` : unit}</Text>
      {target ? (
        <View style={styles.track}>
          <ProgressFill ratio={value / target} color={cine.lime} height={5} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  groceries: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(38,38,38,0.72)',
  },
  groceriesText: { color: cine.lime, fontSize: 15, fontWeight: '800' },
  message: { color: cine.soft, fontSize: 15, lineHeight: 21, fontWeight: '600', marginBottom: 16 },
  sampleTitle: { color: cine.ink, fontSize: 24, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.6, marginTop: 8, marginBottom: 14 },
  week: { flexDirection: 'row', gap: 6 },
  day: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 8,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: 'transparent',
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  dayToday: { borderColor: cine.hairlineLime },
  daySelected: { backgroundColor: cine.lime, borderColor: cine.lime, boxShadow: `0 0 20px ${cine.lime}55` },
  dayName: { color: cine.soft, fontSize: 12, fontWeight: '700' },
  dayDate: { color: cine.ink, fontSize: 21, lineHeight: 26, fontWeight: '900', fontStyle: 'italic', fontVariant: ['tabular-nums'] },
  dayMark: { height: 14, marginTop: 2 },
  onLime: { color: '#050708' },
  summary: { marginTop: 26, marginBottom: 22 },
  dayTitle: { color: cine.ink, fontSize: 38, lineHeight: 42, fontWeight: '900', fontStyle: 'italic', letterSpacing: -1.2 },
  dayKind: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  dayKindText: { color: cine.soft, fontSize: 15, fontWeight: '600' },
  focus: { color: cine.lime, fontSize: 15, fontWeight: '700', marginTop: 6 },
  totals: { flexDirection: 'row', gap: 20, marginTop: 18 },
  total: { flex: 1 },
  totalValue: { color: cine.ink, fontSize: 34, lineHeight: 38, fontWeight: '900', fontStyle: 'italic', letterSpacing: -1, fontVariant: ['tabular-nums'] },
  totalUnit: { color: cine.soft, fontSize: 14, fontWeight: '600' },
  track: { height: 5, borderRadius: 3, marginTop: 10, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.12)' },
});

import { energyBalance, sumNutrients } from '@flex/fitness-engine';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  addWater,
  getCurrentDietPlan,
  getDietPlanAdherence,
  getTargets,
  listMeals,
  waterTotal,
  type MealItem,
  type Targets,
} from '@/src/data/db';
import { currentWeek, formatLongDate, formatShortDate, todayISO } from '@/src/data/dates';
import { sense } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { formatFoodMass, formatWater, unitsOf } from '@/src/units/prefs';
import { BalanceHero } from '@/src/ui/BalanceHero';
import { Icon, MacroBar, Ring, Segment, TabScreen } from '@/src/ui/kit';
import { LivingPhoto } from '@/src/ui/media';
import { PressScale, ProgressFill, StaggerItem } from '@/src/ui/motion';
import { FoodThumb } from '@/src/ui/food/FoodThumb';
import { photos } from '@/src/ui/photos';
import { useTheme } from '@/src/ui/theme';
import { refreshHomeWidgets } from '@/src/widgets/sync';

const WATER_GOAL_ML = 3000;
const WATER_STEP_ML = 250;
const MEAL_ORDER = ['Breakfast', 'Lunch', 'Dinner', 'Snack', 'snap'] as const;

export default function Fuel() {
  const theme = useTheme();
  const { db, account, profile, plan } = useApp();
  const [segment, setSegment] = useState('Today');
  const [meals, setMeals] = useState<MealItem[]>([]);
  const [targets, setTargets] = useState<Targets | null>(null);
  const [water, setWater] = useState(0);
  const [hasDietPlan, setHasDietPlan] = useState(false);
  const [dietMatch, setDietMatch] = useState<{ planned: number; matched: number }>({ planned: 0, matched: 0 });
  const today = todayISO();
  const week = currentWeek();

  const load = useCallback(() => {
    if (!db || !account) return;
    const from = segment === 'Week' ? week.from : today;
    const to = segment === 'Week' ? week.to : today;
    listMeals(db, account.id, from, to).then(setMeals);
    getTargets(db, account.id).then(setTargets);
    waterTotal(db, account.id, today).then((row) => setWater(row.total));
    getCurrentDietPlan(db, account.id).then((row) => setHasDietPlan(!!row));
    getDietPlanAdherence(db, account.id, today).then((row) =>
      setDietMatch({ planned: row.plannedSlots, matched: row.matchedSlots }),
    );
  }, [db, account, segment, today, week.from, week.to]);
  useFocusEffect(
    useCallback(() => {
      load();
      if (db && account) void refreshHomeWidgets(db, account.id, profile, plan);
    }, [load, db, account, profile, plan]),
  );

  const totals = sumNutrients(meals.map((meal) => ({ kcal: meal.kcal, proteinG: meal.proteinG, carbsG: meal.carbsG, fatG: meal.fatG })));
  const hide = profile?.hideCalorieTargets || targets?.hideCalories;
  // A week is shown per day that has food logged, so the days still to come do not drag the average down.
  const loggedDays = segment === 'Week' ? Math.max(1, new Set(meals.map((meal) => meal.localDate)).size) : 1;
  const avgKcal = Math.round(totals.kcal / loggedDays);
  const balance = useMemo(
    () =>
      energyBalance({
        loggedKcal: segment === 'Week' ? avgKcal : totals.kcal,
        targetKcal: targets?.kcal ?? null,
        hideCalories: hide,
        mealsLogged: meals.length,
      }),
    [avgKcal, hide, meals.length, segment, targets?.kcal, totals.kcal],
  );

  const diabetesAware = (profile?.conditionIds ?? []).some((id) => id === 'type2_diabetes' || id === 'prediabetes');
  const grouped = useMemo(() => {
    const buckets = new Map<string, MealItem[]>();
    for (const meal of meals) {
      const key = meal.mealType || 'Snack';
      const list = buckets.get(key) ?? [];
      list.push(meal);
      buckets.set(key, list);
    }
    const ordered = MEAL_ORDER.filter((key) => buckets.has(key));
    const extras = [...buckets.keys()].filter((key) => !MEAL_ORDER.includes(key as (typeof MEAL_ORDER)[number]));
    return [...ordered, ...extras].map((key) => ({ key, items: buckets.get(key) ?? [] }));
  }, [meals]);

  const volumeUnit = unitsOf(profile).volumeUnit;
  const massUnit = unitsOf(profile).massUnit;
  const waterShown = formatWater(water, volumeUnit);
  const waterPct = Math.min(1, water / WATER_GOAL_ML);

  async function quickAddWater() {
    if (!db || !account) return;
    void sense.play(water < WATER_GOAL_ML && water + WATER_STEP_ML >= WATER_GOAL_ML ? 'success' : 'commit');
    await addWater(db, account.id, today, WATER_STEP_ML);
    setWater((await waterTotal(db, account.id, today)).total);
    void refreshHomeWidgets(db, account.id, profile, plan);
  }

  return (
    <TabScreen>
      <StaggerItem index={0}>
        <Text style={[styles.date, { color: theme.muted }]}>{formatLongDate(today)}</Text>
        <Text accessibilityRole="header" style={[styles.title, { color: theme.ink }]}>
          Fuel
        </Text>
      </StaggerItem>

      <StaggerItem index={1}>
        <PressScale
          accessibilityRole="button"
          accessibilityLabel="Log a meal with camera"
          onPress={() => router.push('/snap')}
          style={styles.hero}
        >
          <View style={[styles.heroCopy, { backgroundColor: theme.primary }]}>
            <Text style={[styles.heroKicker, { color: theme.onPrimary }]}>Snap</Text>
            <Text style={[styles.heroTitle, { color: theme.onPrimary }]}>Log anything</Text>
            <Text style={[styles.heroBody, { color: 'rgba(10,10,10,0.68)' }]}>
              Plate, product, or label.
            </Text>
            <View style={styles.heroCta}>
              <Text style={[styles.heroCtaText, { color: theme.primary }]}>Open Snap</Text>
            </View>
          </View>
          <View style={styles.heroMedia}>
            <LivingPhoto source={photos.meal_scan} style={StyleSheet.absoluteFill} intensity={0.45} />
          </View>
        </PressScale>
      </StaggerItem>

      <StaggerItem index={2}>
        <PressScale
          accessibilityRole="button"
          onPress={() => router.push('/nutrition/meal-plan')}
          style={[styles.surface, { backgroundColor: theme.card, marginBottom: 12 }]}
        >
          <Text style={[styles.kicker, { color: theme.muted }]}>Diet plan</Text>
          <Text style={[styles.surfaceTitle, { color: theme.ink }]}>
            {!hasDietPlan
              ? 'No diet plan yet'
              : dietMatch.planned === 0
                ? 'Diet plan active'
                : `${dietMatch.matched} of ${dietMatch.planned} planned meals logged today`}
          </Text>
          <Text style={[styles.link, { color: theme.primary }]}>
            {!hasDietPlan ? 'Build diet plan' : 'Open diet plan'}
          </Text>
        </PressScale>
        <View style={styles.actions}>
          <Action icon="search" label="Search" onPress={() => router.push('/nutrition/search')} />
          <Action icon="snaps" label="Snaps" onPress={() => router.push('/snaps')} />
          <Action icon="fuel" label="Custom" onPress={() => router.push('/nutrition/custom-food')} />
        </View>
      </StaggerItem>

      <StaggerItem index={3}>
        <Segment options={['Today', 'Week', 'Targets']} value={segment} onChange={setSegment} />
      </StaggerItem>

      {segment === 'Targets' ? (
        <StaggerItem index={4}>
          <PressScale
            accessibilityRole="button"
            onPress={() => router.push('/nutrition/goals')}
            style={[styles.surface, { backgroundColor: theme.card }]}
          >
            <Text style={[styles.kicker, { color: theme.muted }]}>Targets</Text>
            <Text style={[styles.surfaceTitle, { color: theme.ink }]}>
              {hide ? 'Calorie target hidden' : targets?.kcal ? `${targets.kcal.toLocaleString('en-US')} kcal` : 'Set a target'}
            </Text>
            <Text style={[styles.surfaceBody, { color: theme.muted }]}>
              {targets?.source ?? 'Confirm a daily budget when you want remaining energy.'}
              {targets?.proteinG ? ` · Protein ${targets.proteinG} g` : ''}
            </Text>
            <Text style={[styles.link, { color: theme.primary }]}>Edit goals</Text>
          </PressScale>
        </StaggerItem>
      ) : (
        <>
          <StaggerItem index={4}>
            <BalanceHero
              balance={{
                ...balance,
                headline:
                  segment === 'Week' && balance.status !== 'hidden' && balance.status !== 'no_target'
                    ? balance.headline.replace('left', 'left / day avg').replace('logged', 'avg / day')
                    : balance.headline,
                detail: balance.detail,
              }}
              onPress={() => router.push('/nutrition/goals')}
            />
          </StaggerItem>

          <StaggerItem index={5}>
            <View style={[styles.surface, { backgroundColor: theme.card }]}>
              <View style={styles.macroRow}>
                <Ring value={hide ? meals.length : totals.kcal / loggedDays} target={hide ? null : targets?.kcal ?? null} caption={hide ? 'logged' : segment === 'Week' ? 'kcal / day' : 'kcal'} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <MacroBar label="Protein" value={totals.proteinG / loggedDays} target={targets?.proteinG ?? null} color={theme.protein} />
                  <MacroBar label="Carbs" value={totals.carbsG / loggedDays} target={targets?.carbsG ?? null} color={theme.carbs} />
                  <MacroBar label="Fat" value={totals.fatG / loggedDays} target={targets?.fatG ?? null} color={theme.fat} />
                </View>
              </View>
              {diabetesAware ? (
                <Text style={[styles.note, { color: theme.muted }]}>
                  Carb totals are for awareness — not a glucose reading.
                </Text>
              ) : null}
            </View>
          </StaggerItem>
        </>
      )}

      <StaggerItem index={6}>
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.ink }]}>{segment === 'Week' ? 'This week’s meals' : 'Today’s meals'}</Text>
          <PressScale accessibilityRole="button" onPress={() => router.push('/nutrition/diary')}>
            <Text style={[styles.linkInline, { color: theme.primary }]}>Diary</Text>
          </PressScale>
        </View>
      </StaggerItem>

      {meals.length === 0 ? (
        <StaggerItem index={7}>
          <View style={[styles.surface, styles.empty, { backgroundColor: theme.card }]}>
            <View style={[styles.emptyMark, { backgroundColor: theme.primarySoft }]}>
              <Icon name="fuel" color={theme.primary} size={22} />
            </View>
            <Text style={[styles.emptyTitle, { color: theme.ink }]}>Nothing logged yet</Text>
            <Text style={[styles.surfaceBody, { color: theme.muted }]}>
              Snap a plate, search the catalog, or add a custom food. Confirmed entries show up here.
            </Text>
            <PressScale
              accessibilityRole="button"
              onPress={() => router.push('/nutrition/search')}
              style={[styles.emptyBtn, { backgroundColor: theme.primary }]}
            >
              <Text style={[styles.emptyBtnText, { color: theme.onPrimary }]}>Search foods</Text>
            </PressScale>
          </View>
        </StaggerItem>
      ) : (
        grouped.map((group, groupIndex) => (
          <StaggerItem key={group.key} index={7 + groupIndex}>
            <Text style={[styles.group, { color: theme.muted }]}>{group.key === 'snap' ? 'Meal snap' : group.key}</Text>
            <View style={[styles.list, { backgroundColor: theme.card }]}>
              {group.items.map((meal, mealIndex) => (
                <PressScale
                  key={meal.id}
                  accessibilityRole="button"
                  onPress={() => router.push('/nutrition/diary')}
                  style={[
                    styles.meal,
                    mealIndex < group.items.length - 1
                      ? { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.divider }
                      : null,
                  ]}
                >
                  <FoodThumb name={meal.foodName} size={52} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ color: theme.ink, fontWeight: '700', fontSize: 15.5 }} numberOfLines={1}>
                      {meal.foodName}
                    </Text>
                    <Text style={{ color: theme.muted, marginTop: 3, fontSize: 13, fontVariant: ['tabular-nums'] }}>
                      {segment === 'Week' ? `${formatShortDate(meal.localDate)} · ` : ''}{formatFoodMass(meal.grams, massUnit)}{hide ? '' : ` · ${meal.kcal} kcal`}
                    </Text>
                  </View>
                  <View style={[styles.proteinPill, { backgroundColor: theme.primarySoft }]}>
                    <Text style={{ color: theme.primary, fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
                      P {Math.round(meal.proteinG)}
                    </Text>
                  </View>
                </PressScale>
              ))}
            </View>
          </StaggerItem>
        ))
      )}

      <StaggerItem index={16}>
        <View style={[styles.surface, styles.water, { backgroundColor: theme.card }]}>
          <PressScale
            accessibilityRole="button"
            accessibilityLabel={`Water, ${waterShown} today. Open hydration`}
            onPress={() => router.push('/nutrition/water')}
            style={{ flex: 1, minWidth: 0 }}
          >
            <Text style={[styles.kicker, { color: theme.muted }]}>Water</Text>
            <Text style={[styles.waterValue, { color: theme.ink }]}>{waterShown}</Text>
            <View style={[styles.waterTrack, { backgroundColor: theme.input }]}>
              <ProgressFill ratio={waterPct} color={theme.primary} height={6} />
            </View>
            <Text style={[styles.surfaceBody, { color: theme.muted, marginTop: 8 }]}>of {formatWater(WATER_GOAL_ML, volumeUnit)} today</Text>
          </PressScale>
          <PressScale
            accessibilityRole="button"
            accessibilityLabel={`Add ${formatWater(WATER_STEP_ML, volumeUnit)}`}
            onPress={quickAddWater}
            style={[styles.waterMark, { backgroundColor: theme.primary }]}
          >
            <Text style={{ color: theme.onPrimary, fontWeight: '800', fontSize: 13 }}>+ {formatWater(WATER_STEP_ML, volumeUnit)}</Text>
          </PressScale>
        </View>
      </StaggerItem>
    </TabScreen>
  );
}

function Action({
  icon,
  label,
  onPress,
}: {
  icon: 'search' | 'snaps' | 'fuel';
  label: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <PressScale
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.action, { backgroundColor: theme.card }]}
    >
      <View style={[styles.actionIcon, { backgroundColor: theme.primarySoft }]}>
        <Icon name={icon} color={theme.primary} size={18} />
      </View>
      <Text style={{ color: theme.ink, fontWeight: '700', fontSize: 13.5 }}>{label}</Text>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  date: { fontSize: 13, fontWeight: '600', marginBottom: 4 },
  title: { fontSize: 34, fontWeight: '900', fontStyle: 'italic', letterSpacing: -1.2, marginBottom: 18 },
  hero: {
    height: 196,
    borderRadius: 32,
    overflow: 'hidden',
    marginBottom: 14,
    flexDirection: 'row',
    width: '100%',
  },
  heroCopy: {
    flex: 1.25,
    minWidth: 0,
    maxWidth: '58%',
    paddingTop: 16,
    paddingBottom: 16,
    paddingLeft: 18,
    paddingRight: 12,
    justifyContent: 'space-between',
  },
  heroMedia: { flex: 1, minWidth: 0, overflow: 'hidden' },
  heroKicker: { fontSize: 12, fontWeight: '800', letterSpacing: 0.2 },
  heroTitle: { fontSize: 24, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.7, lineHeight: 28 },
  heroBody: { fontSize: 13, lineHeight: 18, marginTop: 4 },
  heroCta: {
    alignSelf: 'flex-start',
    marginTop: 10,
    backgroundColor: 'rgba(0,0,0,0.88)',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  heroCtaText: { fontWeight: '800', fontSize: 13 },
  actions: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  action: {
    flex: 1,
    minHeight: 76,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  actionIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  surface: {
    borderRadius: 28,
    padding: 18,
    marginBottom: 14,
  },
  kicker: { fontSize: 12, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase', marginBottom: 6 },
  surfaceTitle: { fontSize: 26, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.7 },
  surfaceBody: { marginTop: 6, fontSize: 14, lineHeight: 20 },
  link: { marginTop: 16, fontWeight: '700', fontSize: 14 },
  linkInline: { fontWeight: '700', fontSize: 14 },
  macroRow: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  note: { marginTop: 14, fontSize: 12.5, lineHeight: 17 },
  section: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 18, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.3 },
  group: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginBottom: 8,
    marginTop: 2,
    textTransform: 'uppercase',
  },
  list: { borderRadius: 28, overflow: 'hidden', marginBottom: 14 },
  meal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
    paddingHorizontal: 14,
    minHeight: 76,
  },
  proteinPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  empty: { paddingVertical: 24, alignItems: 'flex-start' },
  emptyMark: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: { fontSize: 20, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.4 },
  emptyBtn: {
    marginTop: 16,
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBtnText: { fontWeight: '800', fontSize: 14 },
  water: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 4, marginBottom: 8 },
  waterValue: { fontSize: 28, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.8, marginTop: 2 },
  waterTrack: { height: 6, borderRadius: 999, overflow: 'hidden', marginTop: 12 },
  waterMark: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

import { dailyGuidance, energyBalance, featuredPrograms, programsByCategory, sumNutrients, type ProgramCategory } from '@formiq/fitness-engine';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Image, ScrollView, Text, View } from 'react-native';
import {
  countCompletedSessions,
  getActiveSession,
  getTargets,
  latestBp,
  latestCheckIn,
  latestGlucose,
  latestMedCheckIn,
  latestSleep,
  listMeals,
  type MealItem,
  type SessionRecord,
  type Targets,
} from '@/src/data/db';
import { currentWeek, formatLongDate, greeting, todayISO, weekdayIndex } from '@/src/data/dates';
import { useApp } from '@/src/state/app';
import { BalanceHero } from '@/src/ui/BalanceHero';
import { GuidanceRail } from '@/src/ui/GuidanceRail';
import { HeroCard, RowProgramCard } from '@/src/ui/HeroCard';
import { Chip, Icon, MacroBar, Note, Ring, TabScreen } from '@/src/ui/kit';
import { PressScale, StaggerItem } from '@/src/ui/motion';
import { photos, programStill, sessionStill } from '@/src/ui/photos';
import { ResponsiveGrid, ResponsiveSplit, useResponsive } from '@/src/ui/responsive';
import { useTheme } from '@/src/ui/theme';
import { TodayPlanHero } from '@/src/ui/TodayPlanHero';

const FILTERS: { label: string; id: ProgramCategory | 'all' }[] = [
  { label: 'Full Body', id: 'full-body' },
  { label: 'Upper', id: 'upper' },
  { label: 'Lower', id: 'lower' },
  { label: 'HIIT', id: 'hiit' },
  { label: 'Mobility', id: 'mobility' },
  { label: 'Beginner', id: 'beginner' },
];

export default function Today() {
  const theme = useTheme();
  const { titleSize } = useResponsive();
  const { db, account, profile, plan } = useApp();
  const [meals, setMeals] = useState<MealItem[]>([]);
  const [targets, setTargets] = useState<Targets | null>(null);
  const [active, setActive] = useState<SessionRecord | null>(null);
  const [completed, setCompleted] = useState(0);
  const [checkIn, setCheckIn] = useState<string | null>(null);
  const [glucoseLabel, setGlucoseLabel] = useState<string | null>(null);
  const [bpLabel, setBpLabel] = useState<string | null>(null);
  const [sleepLabel, setSleepLabel] = useState<string | null>(null);
  const [medCheckInToday, setMedCheckInToday] = useState(false);
  const [filter, setFilter] = useState<ProgramCategory | 'all'>('full-body');
  const today = todayISO();
  const week = currentWeek();

  const load = useCallback(() => {
    if (!db || !account) return;
    listMeals(db, account.id, today, today).then(setMeals);
    getTargets(db, account.id).then(setTargets);
    getActiveSession(db, account.id).then(setActive);
    countCompletedSessions(db, account.id, week.from, week.to).then(setCompleted);
    latestCheckIn(db, account.id).then((row) => setCheckIn(row ? `Energy ${row.energy}/5` : null));
    latestGlucose(db, account.id).then((row) => setGlucoseLabel(row ? `${Math.round(row.mgDl)} mg/dL` : null));
    latestBp(db, account.id).then((row) => setBpLabel(row ? `${row.systolic}/${row.diastolic}` : null));
    latestSleep(db, account.id).then((row) => setSleepLabel(row ? `${row.hours}h` : null));
    latestMedCheckIn(db, account.id).then((row) => setMedCheckInToday(!!row && row.localDate === today));
  }, [db, account, today, week.from, week.to]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const day = plan?.plan.days[weekdayIndex(today)];
  const totals = sumNutrients(meals.map((meal) => ({ kcal: meal.kcal, proteinG: meal.proteinG, carbsG: meal.carbsG, fatG: meal.fatG })));
  const hideCalories = profile?.hideCalorieTargets || targets?.hideCalories;
  const planned = plan?.plan.days.filter((item) => item.kind === 'training').length ?? 0;
  const balance = useMemo(
    () =>
      energyBalance({
        loggedKcal: totals.kcal,
        targetKcal: targets?.kcal ?? null,
        hideCalories,
        mealsLogged: meals.length,
      }),
    [hideCalories, meals.length, targets?.kcal, totals.kcal],
  );
  const guidance = useMemo(() => {
    const cards = dailyGuidance({
      conditionIds: profile?.conditionIds,
      medicationNames: profile?.medications.map((item) => item.name),
      mealsLogged: meals.length,
      balance,
      // Plan / resume lives in TodayPlanHero — keep the rail for fuel + health nudges.
      hasPlannedWorkout: false,
      hasActiveWorkout: false,
      checkInLabel: checkIn,
      latestGlucoseLabel: glucoseLabel,
      latestBpLabel: bpLabel,
      latestSleepLabel: sleepLabel,
      medCheckInToday,
    });
    return cards;
  }, [
    balance,
    bpLabel,
    checkIn,
    glucoseLabel,
    meals.length,
    medCheckInToday,
    profile?.conditionIds,
    profile?.medications,
    sleepLabel,
  ]);

  const catalog = useMemo(() => programsByCategory(filter).slice(0, 6), [filter]);
  const hero = catalog[0] ?? featuredPrograms()[0];
  const secondary = catalog[1];

  const openTodayPlan = () => {
    if (active) {
      router.push(`/workout/active/${active.id}`);
      return;
    }
    if (day?.kind === 'training') {
      router.push(`/workout/template/plan-${day.weekday}`);
      return;
    }
    router.push('/(tabs)/train');
  };

  return (
    <TabScreen>
      <StaggerItem index={0}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, width: '100%' }}>
          <PressScale
            accessibilityRole="button"
            accessibilityLabel="Settings"
            onPress={() => router.push('/settings')}
            style={{ width: 48, height: 48, borderRadius: 24, overflow: 'hidden', backgroundColor: theme.card }}
          >
            <Image source={photos.avatar} style={{ width: 48, height: 48 }} />
          </PressScale>
          <View style={{ flex: 1, minWidth: 0, marginHorizontal: 14 }}>
            <Text style={{ color: theme.muted, fontSize: 13 }} numberOfLines={1}>{formatLongDate(today)}</Text>
            <Text accessibilityRole="header" style={{ color: theme.ink, fontSize: 26, fontWeight: '800', letterSpacing: -0.8 }} numberOfLines={1}>{greeting()}</Text>
          </View>
          <PressScale
            accessibilityRole="button"
            accessibilityLabel="Notifications"
            onPress={() => router.push('/settings/notifications')}
            style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: theme.card, alignItems: 'center', justifyContent: 'center' }}
          >
            <Icon name="bell" color={theme.ink} />
            <View style={{ position: 'absolute', top: 12, right: 14, width: 8, height: 8, borderRadius: 4, backgroundColor: '#FF3B30' }} />
          </PressScale>
        </View>
      </StaggerItem>

      {(active || day) ? (
        <StaggerItem index={1}>
          <TodayPlanHero
            mode={active ? 'resume' : day?.kind === 'training' ? 'training' : 'rest'}
            title={
              active
                ? active.label || 'Resume workout'
                : day?.kind === 'training'
                  ? day.label
                  : 'Recovery day'
            }
            detail={
              active
                ? 'Your sets are saved on this device — pick up where you left off.'
                : day?.kind === 'training'
                  ? `${day.exerciseIds.length} exercises · tap Start when you’re ready`
                  : 'No programmed session today. Stretch, walk, or browse the library if you want to move.'
            }
            weekProgress={planned > 0 ? `${completed}/${planned} this week` : undefined}
            minutes={active ? undefined : day?.kind === 'training' ? day.minutes : undefined}
            image={sessionStill(
              active?.label || day?.label || 'Rest',
              active?.exercises.map((block) => block.exerciseId) ?? day?.exerciseIds,
            )}
            onPress={openTodayPlan}
          />
        </StaggerItem>
      ) : null}

      <GuidanceRail cards={guidance} />

      <StaggerItem index={2}>
        <BalanceHero balance={balance} onPress={() => router.push('/(tabs)/fuel')} />
      </StaggerItem>

      <StaggerItem index={3}>
        <View style={{ marginBottom: 6, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', width: '100%' }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1.1, marginBottom: 4 }}>LIBRARY</Text>
            <Text style={{ color: theme.ink, fontSize: titleSize, fontWeight: '800', letterSpacing: -1.2 }}>Browse workouts</Text>
          </View>
          <PressScale accessibilityRole="button" onPress={() => router.push('/(tabs)/train')} style={{ paddingBottom: 4 }}>
            <Text style={{ color: theme.primary, fontWeight: '700' }}>See all</Text>
          </PressScale>
        </View>
        <Text style={{ color: theme.muted, marginBottom: 14, fontSize: 13 }}>Extras beyond today’s plan</Text>
      </StaggerItem>

      <StaggerItem index={2}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 14, paddingRight: 8 }}>
          {FILTERS.map((item) => (
            <Chip key={item.id} label={item.label} selected={filter === item.id} onPress={() => setFilter(item.id)} />
          ))}
        </ScrollView>
      </StaggerItem>

      <ResponsiveSplit
        style={{ marginBottom: 8, width: '100%' }}
        left={
          hero ? (
            <StaggerItem index={4}>
              <HeroCard
                title={hero.title}
                subtitle={`${hero.seriesCount} series · ${hero.estimatedKcal} kcal est.`}
                minutes={hero.minutes}
                level={hero.level}
                image={programStill(hero)}
                onPress={() => router.push(`/workout/program/${hero.id}`)}
                accent={false}
              />
            </StaggerItem>
          ) : null
        }
        right={
          secondary ? (
            <StaggerItem index={5}>
              <RowProgramCard
                title={secondary.title}
                subtitle={`${secondary.minutes} min · ${secondary.exerciseIds.length} exercises`}
                intensity={secondary.intensity}
                image={programStill(secondary)}
                onPress={() => router.push(`/workout/program/${secondary.id}`)}
              />
            </StaggerItem>
          ) : null
        }
      />

      <StaggerItem index={6}>
        <View style={{ marginTop: 10, marginBottom: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
          <Text style={{ color: theme.ink, fontSize: 20, fontWeight: '700', flex: 1, minWidth: 0 }} numberOfLines={1}>
            More in {FILTERS.find((item) => item.id === filter)?.label}
          </Text>
          <PressScale accessibilityRole="button" onPress={() => router.push('/(tabs)/train')}>
            <Text style={{ color: theme.primary, fontWeight: '700' }}>See all</Text>
          </PressScale>
        </View>
      </StaggerItem>

      <ResponsiveGrid>
        {catalog.slice(2).map((program, index) => (
          <StaggerItem key={program.id} index={7 + index}>
            <RowProgramCard
              title={program.title}
              subtitle={`${program.minutes} min · ${program.level} · ${program.intensity}`}
              intensity={program.intensity}
              image={programStill(program)}
              onPress={() => router.push(`/workout/program/${program.id}`)}
              light={index % 2 === 1}
            />
          </StaggerItem>
        ))}
      </ResponsiveGrid>

      <StaggerItem index={12}>
        <View style={{ marginTop: 10, marginBottom: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: theme.ink, fontSize: 20, fontWeight: '700' }}>Daily fuel</Text>
          <PressScale accessibilityRole="button" onPress={() => router.push('/(tabs)/fuel')}>
            <Text style={{ color: theme.primary, fontWeight: '700' }}>Details</Text>
          </PressScale>
        </View>
        <View style={{ backgroundColor: theme.card, borderRadius: 28, padding: 16, width: '100%' }}>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', marginBottom: 12 }}>
            <Image source={photos.breakfast} style={{ width: 52, height: 52, borderRadius: 14 }} resizeMode="cover" accessibilityIgnoresInvertColors />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ color: theme.ink, fontWeight: '800' }}>Today’s plate</Text>
              <Text style={{ color: theme.muted, marginTop: 2 }}>{meals.length ? `${meals.length} meals logged` : 'Nothing logged yet'}</Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <Ring value={totals.kcal} target={hideCalories ? null : targets?.kcal ?? null} caption={hideCalories ? 'kcal logged' : targets?.kcal ? `of ${targets.kcal} kcal` : 'kcal logged'} />
            <View style={{ flex: 1, minWidth: 160 }}>
              <MacroBar label="Protein" value={totals.proteinG} target={targets?.proteinG ?? null} color={theme.protein} />
              <MacroBar label="Carbs" value={totals.carbsG} target={targets?.carbsG ?? null} color={theme.carbs} />
              <MacroBar label="Fat" value={totals.fatG} target={targets?.fatG ?? null} color={theme.fat} />
            </View>
          </View>
        </View>
      </StaggerItem>

      <Note
        title="Coach insight"
        body={checkIn ? `Latest check-in: ${checkIn}. It does not change today’s plan until you accept a proposal.` : 'Log a check-in if you want today’s intensity to consider how you feel. Wearable data is not connected.'}
      />
    </TabScreen>
  );
}

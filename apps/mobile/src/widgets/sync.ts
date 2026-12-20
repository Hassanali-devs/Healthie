import { nextTrainingDay, plannedRunOn, runCount, runLabel, scheduledDay, sumNutrients, trainingTally, weekOf } from '@flex/fitness-engine';
import { Platform } from 'react-native';
import type * as SQLite from 'expo-sqlite';
import { loadTrainingCalendar, workoutHref } from '@/src/data/calendar';
import { getTargets, listMeals, waterTotal, type Profile } from '@/src/data/db';
import { greeting, relativeDay, todayISO } from '@/src/data/dates';
import { formatWater, unitsOf } from '@/src/units/prefs';
import { getStreakSnapshot } from '@/src/gamification';

type Db = SQLite.SQLiteDatabase;

type WidgetApi = {
  updateSnapshot: (props: Record<string, unknown>) => void;
  reload?: () => void;
};

type WidgetModules = {
  SnapWidget: WidgetApi;
  TodayWidget: WidgetApi;
  FuelWidget: WidgetApi;
  StreakWidget: WidgetApi;
  QuickActionsWidget: WidgetApi;
};

function widgetsSupported(): boolean {
  return Platform.OS === 'ios' || Platform.OS === 'android';
}

/** Lazy-load so missing ExpoUI / ExpoWidgets native pods cannot crash app launch. */
function loadWidgets(): WidgetModules | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { requireOptionalNativeModule } = require('expo') as {
      requireOptionalNativeModule: (name: string) => unknown;
    };
    // Widget layouts import @expo/ui which hard-requires ExpoUI at module load.
    if (!requireOptionalNativeModule('ExpoUI') || !requireOptionalNativeModule('ExpoWidgets')) {
      return null;
    }
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const SnapWidget = require('../../widgets/SnapWidget').default as WidgetApi;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const TodayWidget = require('../../widgets/TodayWidget').default as WidgetApi;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const FuelWidget = require('../../widgets/FuelWidget').default as WidgetApi;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const StreakWidget = require('../../widgets/StreakWidget').default as WidgetApi;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const QuickActionsWidget = require('../../widgets/QuickActionsWidget').default as WidgetApi;
    return { SnapWidget, TodayWidget, FuelWidget, StreakWidget, QuickActionsWidget };
  } catch {
    return null;
  }
}

function formatMacro(grams: number, target: number | null | undefined, letter: string): string {
  if (target != null && target > 0) return `${letter} ${Math.round(grams)}/${Math.round(target)}g`;
  return `${letter} ${Math.round(grams)}g`;
}

/**
 * Push the latest local DB snapshot into all home screen widgets.
 * Safe to call often; no-ops on web / when native widgets are unavailable.
 */
export async function refreshHomeWidgets(
  db: Db,
  userId: string,
  profile: Profile | null,
): Promise<void> {
  if (!widgetsSupported()) return;

  try {
    const widgets = loadWidgets();
    if (!widgets) return;

    const today = todayISO();
    const [calendar, meals, targets, streak, water] = await Promise.all([
      loadTrainingCalendar(db, userId),
      listMeals(db, userId, today, today),
      getTargets(db, userId),
      getStreakSnapshot(db, userId),
      waterTotal(db, userId, today),
    ]);

    const totals = sumNutrients(
      meals.map((meal) => ({
        kcal: meal.kcal,
        proteinG: meal.proteinG,
        carbsG: meal.carbsG,
        fatG: meal.fatG,
      })),
    );
    const hideCalories = !!(profile?.hideCalorieTargets || targets?.hideCalories);
    const { planned, workouts, runs } = trainingTally(calendar, weekOf(today));
    const weekProgress = [planned > 0 ? `${workouts}/${planned} this week` : `${workouts} sessions this week`, runs ? runCount(runs) : null]
      .filter(Boolean)
      .join(' · ');
    const waterShown = formatWater(water.total, unitsOf(profile).volumeUnit);
    const kcalTarget = targets?.kcal ?? 0;
    const progress = hideCalories
      ? Math.min(1, meals.length / 3)
      : kcalTarget > 0
        ? Math.min(1, totals.kcal / kcalTarget)
        : 0;

    let mode: 'training' | 'rest' | 'resume' | 'empty' = 'empty';
    let title = 'Open FLEX';
    let detail = 'Your plan will show here after setup.';
    let deepLink = 'flex:///';

    const day = scheduledDay(calendar, today);
    const done = calendar.workouts.find((workout) => workout.date === today);
    const next = nextTrainingDay(calendar);
    const run = plannedRunOn(calendar, today);
    const nextUp = next ? `Next up: ${next.label} · ${relativeDay(next.date, today)}` : 'Stretch, walk, or browse workouts.';
    if (calendar.live) {
      mode = 'resume';
      title = calendar.live.label || 'Resume workout';
      detail = 'Pick up where you left off.';
      deepLink = `flex:///workout/active/${calendar.live.id}`;
    } else if (done) {
      mode = 'training';
      title = `${done.label} done`;
      detail = nextUp;
      deepLink = `flex:///workout/history/${done.id}`;
    } else if (day?.kind === 'training') {
      mode = 'training';
      title = day.label;
      detail = [`${day.exerciseIds.length} exercises`, `${day.minutes} min`, run && runLabel(run)].filter(Boolean).join(' · ');
      deepLink = `flex://${workoutHref(day)}`;
    } else if (run) {
      mode = 'training';
      title = runLabel(run);
      detail = 'On your plan for today.';
      deepLink = 'flex:///run';
    } else if (day) {
      mode = 'rest';
      title = 'Recovery day';
      detail = nextUp;
      deepLink = 'flex:///train';
    }

    widgets.SnapWidget.updateSnapshot({ subtitle: 'Tap to open camera' });
    widgets.TodayWidget.updateSnapshot({ mode, title, detail, weekProgress, deepLink });
    widgets.FuelWidget.updateSnapshot({
      kcalLabel: hideCalories
        ? `${meals.length} meals`
        : `${Math.round(totals.kcal)}${kcalTarget ? ` / ${Math.round(kcalTarget)}` : ''} kcal`,
      proteinLabel: formatMacro(totals.proteinG, targets?.proteinG, 'P'),
      carbsLabel: formatMacro(totals.carbsG, targets?.carbsG, 'C'),
      fatLabel: formatMacro(totals.fatG, targets?.fatG, 'F'),
      waterLabel: `${waterShown} water`,
      progress,
      hideCalories,
      mealsLogged: meals.length,
    });
    widgets.StreakWidget.updateSnapshot({
      current: streak.current,
      longest: streak.longest,
      level: streak.level,
      xp: streak.xp,
      paused: streak.paused,
      weekSessions: weekProgress,
    });
    widgets.QuickActionsWidget.updateSnapshot({ greeting: greeting() });
  } catch {
    // Widgets require a native rebuild; ignore until the extension exists.
  }
}

/** Lightweight Snap-only refresh (e.g. after opening Snap). */
export function pingSnapWidget(): void {
  if (!widgetsSupported()) return;
  try {
    const widgets = loadWidgets();
    if (!widgets) return;
    widgets.SnapWidget.updateSnapshot({ subtitle: 'Tap to open camera' });
    widgets.SnapWidget.reload?.();
  } catch {
    // no-op
  }
}

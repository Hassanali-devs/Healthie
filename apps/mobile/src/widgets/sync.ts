import { sumNutrients } from '@flex/fitness-engine';
import { Platform } from 'react-native';
import type * as SQLite from 'expo-sqlite';
import {
  countCompletedSessions,
  getActiveSession,
  getTargets,
  listMeals,
  waterTotal,
  type Profile,
  type StoredPlan,
} from '@/src/data/db';
import { currentWeek, greeting, todayISO, weekdayIndex } from '@/src/data/dates';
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
  plan: StoredPlan | null,
): Promise<void> {
  if (!widgetsSupported()) return;

  try {
    const widgets = loadWidgets();
    if (!widgets) return;

    const today = todayISO();
    const week = currentWeek();
    const day = plan?.plan.days[weekdayIndex(today)];
    const [meals, targets, active, streak, completed, water] = await Promise.all([
      listMeals(db, userId, today, today),
      getTargets(db, userId),
      getActiveSession(db, userId),
      getStreakSnapshot(db, userId),
      countCompletedSessions(db, userId, week.from, week.to),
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
    const planned = plan?.plan.days.filter((item) => item.kind === 'training').length ?? 0;
    const weekProgress = planned > 0 ? `${completed}/${planned} this week` : `${completed} sessions this week`;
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

    if (active) {
      mode = 'resume';
      title = active.label || 'Resume workout';
      detail = 'Pick up where you left off.';
      deepLink = `flex:///workout/active/${active.id}`;
    } else if (day?.kind === 'training') {
      mode = 'training';
      title = day.label;
      detail = `${day.exerciseIds.length} exercises · ${day.minutes} min`;
      deepLink = `flex:///workout/template/plan-${day.weekday}`;
    } else if (day) {
      mode = 'rest';
      title = 'Recovery day';
      detail = 'Stretch, walk, or browse workouts.';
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

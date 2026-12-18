import { conditionById, normalizeConditions } from './health';

export type BalanceStatus = 'hidden' | 'no_target' | 'on_track' | 'under' | 'over' | 'empty';

export type EnergyBalance = {
  status: BalanceStatus;
  loggedKcal: number;
  targetKcal: number | null;
  remainingKcal: number | null;
  /** Negative = surplus vs target; positive = still under target. */
  vsTargetKcal: number | null;
  progress: number | null;
  headline: string;
  detail: string;
};

export function energyBalance(input: {
  loggedKcal: number;
  targetKcal: number | null;
  hideCalories?: boolean;
  mealsLogged?: number;
}): EnergyBalance {
  const logged = Math.max(0, Math.round(input.loggedKcal));
  if (input.hideCalories) {
    return {
      status: 'hidden',
      loggedKcal: logged,
      targetKcal: null,
      remainingKcal: null,
      vsTargetKcal: null,
      progress: null,
      headline: 'Calories hidden',
      detail: 'Macros and meals still count. Turn numbers back on anytime in Fuel targets.',
    };
  }
  if (input.targetKcal == null || input.targetKcal <= 0) {
    return {
      status: 'no_target',
      loggedKcal: logged,
      targetKcal: null,
      remainingKcal: null,
      vsTargetKcal: null,
      progress: null,
      headline: logged ? `${logged} kcal logged` : 'No fuel target yet',
      detail: logged
        ? 'Logging works without a target. Confirm one when you want a remaining budget.'
        : 'Set a target to unlock remaining-budget coaching — or just start logging.',
    };
  }

  const target = Math.round(input.targetKcal);
  const remaining = target - logged;
  const progress = Math.min(1.25, logged / target);
  const meals = input.mealsLogged ?? 0;

  if (meals === 0 && logged === 0) {
    return {
      status: 'empty',
      loggedKcal: 0,
      targetKcal: target,
      remainingKcal: target,
      vsTargetKcal: target,
      progress: 0,
      headline: `${target} kcal ready`,
      detail: 'Snap or log a meal to start today’s balance.',
    };
  }

  if (remaining >= target * 0.15) {
    return {
      status: 'under',
      loggedKcal: logged,
      targetKcal: target,
      remainingKcal: remaining,
      vsTargetKcal: remaining,
      progress,
      headline: `${remaining} kcal left`,
      detail: `${logged} of ${target} logged. Plenty of room — keep protein honest.`,
    };
  }

  if (remaining >= -Math.max(80, target * 0.05)) {
    return {
      status: 'on_track',
      loggedKcal: logged,
      targetKcal: target,
      remainingKcal: remaining,
      vsTargetKcal: remaining,
      progress,
      headline: remaining >= 0 ? `${remaining} kcal left` : 'On target',
      detail: `${logged} of ${target} logged. You’re in the band — no need to chase perfection.`,
    };
  }

  return {
    status: 'over',
    loggedKcal: logged,
    targetKcal: target,
    remainingKcal: remaining,
    vsTargetKcal: remaining,
    progress,
    headline: `${Math.abs(remaining)} kcal over`,
    detail: `${logged} of ${target} logged. One plate doesn’t erase the week — note it and move on.`,
  };
}

export type GuidanceCard = {
  id: string;
  eyebrow: string;
  title: string;
  body: string;
  actionLabel: string;
  href: string;
  tone: 'primary' | 'soft' | 'caution';
};

export function dailyGuidance(input: {
  conditionIds?: string[];
  medicationNames?: string[];
  mealsLogged: number;
  balance: EnergyBalance;
  hasPlannedWorkout: boolean;
  hasActiveWorkout: boolean;
  checkInLabel?: string | null;
  latestGlucoseLabel?: string | null;
  latestBpLabel?: string | null;
  latestSleepLabel?: string | null;
  medCheckInToday?: boolean;
  hour?: number;
}): GuidanceCard[] {
  const hour = input.hour ?? new Date().getHours();
  const conditions = normalizeConditions(input.conditionIds ?? []).filter((id) => id !== 'none');
  const cards: GuidanceCard[] = [];

  if (input.hasActiveWorkout) {
    cards.push({
      id: 'resume-workout',
      eyebrow: 'In progress',
      title: 'Finish what you started',
      body: 'Your sets are waiting on this device.',
      actionLabel: 'Resume',
      href: '/(tabs)/train',
      tone: 'primary',
    });
  } else if (input.hasPlannedWorkout && hour < 20) {
    cards.push({
      id: 'train-today',
      eyebrow: 'Coach',
      title: 'Train as planned',
      body: 'The session is on the plan. Hold it — ease only if you ask.',
      actionLabel: 'Open plan',
      href: '/(tabs)/train',
      tone: 'primary',
    });
  }

  if (input.mealsLogged === 0) {
    cards.push({
      id: 'snap-meal',
      eyebrow: 'Coach',
      title: hour < 11 ? 'Log breakfast' : hour < 16 ? 'Log a midday plate' : 'Log today’s food',
      body: 'No meals confirmed yet — that gap is open until you log.',
      actionLabel: 'Open diet plan',
      href: '/nutrition/meal-plan',
      tone: 'primary',
    });
  } else if (input.balance.status === 'under' && (input.balance.remainingKcal ?? 0) > 400 && hour >= 17) {
    cards.push({
      id: 'evening-fuel',
      eyebrow: 'Coach',
      title: 'Fuel still short tonight',
      body: input.balance.detail,
      actionLabel: 'Add food',
      href: '/(tabs)/fuel',
      tone: 'caution',
    });
  } else if (input.balance.status === 'over') {
    cards.push({
      id: 'balance-note',
      eyebrow: 'Coach',
      title: 'Over target — note it',
      body: input.balance.detail,
      actionLabel: 'See Fuel',
      href: '/(tabs)/fuel',
      tone: 'soft',
    });
  }

  if (conditions.includes('type2_diabetes') || conditions.includes('prediabetes')) {
    cards.push({
      id: 'glucose-log',
      eyebrow: 'Health',
      title: input.latestGlucoseLabel ? `Last glucose · ${input.latestGlucoseLabel}` : 'Log a glucose reading',
      body: input.latestGlucoseLabel
        ? 'Manual fingerstick log on this device. Not CGM sync — and never a dosing instruction.'
        : 'Save a fingerstick reading on-device. We never dose insulin from this number.',
      actionLabel: 'Log glucose',
      href: '/health/glucose',
      tone: 'soft',
    });
    cards.push({
      id: 'glucose-aware',
      eyebrow: 'Health',
      title: 'After-meal movement helps',
      body: 'A 10–15 min walk after eating is a lifestyle habit — not a glucose reading or dose.',
      actionLabel: 'Open Progress',
      href: '/(tabs)/progress',
      tone: 'soft',
    });
  }

  if (conditions.includes('obesity') || conditions.includes('type2_diabetes')) {
    const def = conditionById(conditions.includes('obesity') ? 'obesity' : 'type2_diabetes');
    cards.push({
      id: 'protein-anchor',
      eyebrow: 'Fuel',
      title: 'Anchor the next plate with protein',
      body: def?.coachHint || 'Protein-forward plates make deficits easier to keep honest.',
      actionLabel: 'Open Fuel',
      href: '/(tabs)/fuel',
      tone: 'soft',
    });
  }

  if (!input.latestSleepLabel && hour >= 7 && hour < 12) {
    cards.push({
      id: 'sleep-log',
      eyebrow: 'Vitals',
      title: 'Log last night’s sleep',
      body: 'Self-report hours only — we never invent wearable sleep stages.',
      actionLabel: 'Log sleep',
      href: '/health/sleep',
      tone: 'soft',
    });
  } else if (input.latestSleepLabel && hour < 11) {
    cards.push({
      id: 'sleep-log',
      eyebrow: 'Vitals',
      title: `Sleep · ${input.latestSleepLabel}`,
      body: 'Self-report on this device. Use it for recovery tone — not a sleep diagnosis.',
      actionLabel: 'Update',
      href: '/health/sleep',
      tone: 'soft',
    });
  }

  if (!input.latestBpLabel && (hour >= 8 && hour < 11 || hour >= 18 && hour < 21)) {
    cards.push({
      id: 'bp-log',
      eyebrow: 'Vitals',
      title: 'Log a cuff reading',
      body: 'Home blood pressure stays on-device. Never used to change medication.',
      actionLabel: 'Log BP',
      href: '/health/bp',
      tone: 'soft',
    });
  }

  if (input.medicationNames?.length) {
    if (!input.medCheckInToday) {
      cards.push({
        id: 'meds-rhythm',
        eyebrow: 'Meds',
        title: 'Meds rhythm check',
        body: `On file: ${input.medicationNames.slice(0, 2).join(', ')}${input.medicationNames.length > 2 ? '…' : ''}. Timing habit only — never dosing.`,
        actionLabel: 'Check in',
        href: '/health/meds',
        tone: 'caution',
      });
    } else {
      cards.push({
        id: 'meds-note',
        eyebrow: 'Meds',
        title: 'Meds stay with your clinician',
        body: `Rhythm logged today. FLEX never changes a dose.`,
        actionLabel: 'Review list',
        href: '/(onboarding)/medications',
        tone: 'soft',
      });
    }
  }

  if (!input.checkInLabel) {
    cards.push({
      id: 'check-in',
      eyebrow: 'Recovery',
      title: 'How do you feel?',
      body: 'A 20-second check-in helps coaching without inventing wearable data.',
      actionLabel: 'Check in',
      href: '/recovery',
      tone: 'soft',
    });
  }

  // Cap so Today stays cinematic, not a feed.
  const priority = [
    'resume-workout',
    'snap-meal',
    'train-today',
    'glucose-log',
    'meds-rhythm',
    'sleep-log',
    'bp-log',
    'glucose-aware',
    'evening-fuel',
    'balance-note',
    'protein-anchor',
    'check-in',
    'meds-note',
  ];
  return [...cards]
    .sort((a, b) => priority.indexOf(a.id) - priority.indexOf(b.id))
    .slice(0, 4);
}

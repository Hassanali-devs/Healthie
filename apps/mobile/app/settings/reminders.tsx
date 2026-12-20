import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { getNotificationPrefs, saveNotificationPrefs } from '@/src/data/db';
import { syncInbox } from '@/src/data/inbox';
import { syncLocalNudges } from '@/src/data/notifications';
import { useApp } from '@/src/state/app';
import {
  Beat,
  MarqueeChoice,
  NumberDial,
  Stage,
  StageCTA,
  formatClock,
  leaveStage,
  parseClock,
  reminders,
  useBeats,
  type ChoiceOption,
  type ReminderBeat,
} from '@/src/ui/cinematic';

const BEATS: readonly ReminderBeat[] = ['nudges', 'quietStart', 'quietEnd'];

const NUDGES: ChoiceOption<'workouts' | 'meals' | 'health'>[] = [
  { value: 'workouts', label: 'Workout reminders', detail: 'Morning nudge on training days' },
  { value: 'meals', label: 'Meal reminders', detail: 'Midday and evening fuel checks' },
  { value: 'health', label: 'Health habits', detail: 'Walk, sleep, and meds-rhythm nudges (never dosing)' },
];

const CLOCK = { min: 0, max: 1425, step: 15, spacing: 14, majorEvery: 60, labelEvery: 120, format: formatClock, tickLabel: formatClock, typed: 'clock' as const };

export default function Reminders() {
  const { db, account, profile } = useApp();
  const pager = useBeats(BEATS);
  const [workouts, setWorkouts] = useState(true);
  const [meals, setMeals] = useState(true);
  const [health, setHealth] = useState(true);
  const [quietStart, setQuietStart] = useState('22:00');
  const [quietEnd, setQuietEnd] = useState('07:00');
  const [saved, setSaved] = useState(false);
  const [scheduled, setScheduled] = useState(0);
  const [permission, setPermission] = useState('notRequested');
  const { beat } = pager;
  const startMinutes = parseClock(quietStart);
  const endMinutes = parseClock(quietEnd);
  const draft = {
    name: profile?.displayName,
    workouts,
    meals,
    health,
    quietStart: startMinutes ?? 22 * 60,
    quietEnd: endMinutes ?? 7 * 60,
    saved,
    scheduled,
    permission,
  };

  const load = useCallback(() => {
    if (!db || !account) return;
    getNotificationPrefs(db, account.id).then((prefs) => {
      setWorkouts(prefs.workouts);
      setMeals(prefs.meals);
      setHealth(prefs.health);
      setQuietStart(prefs.quietStart);
      setQuietEnd(prefs.quietEnd);
      setPermission(prefs.permission);
    });
  }, [db, account]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  function edit<T>(setter: (value: T) => void) {
    return (value: T) => {
      setSaved(false);
      setter(value);
    };
  }

  async function save() {
    if (!db || !account) return;
    const { getDietPlanAdherence } = await import('@/src/data/db');
    const { todayISO } = await import('@/src/data/dates');
    const adherence = await getDietPlanAdherence(db, account.id, todayISO());
    const dietFollowUp = adherence.plannedSlots > 0 && adherence.matchedSlots < adherence.plannedSlots;
    const result = await syncLocalNudges(
      { workouts, meals, health, quietStart, quietEnd },
      { dietFollowUp },
    );
    await syncInbox(db, account.id);
    await saveNotificationPrefs(db, account.id, {
      workouts,
      meals,
      health,
      quietStart,
      quietEnd,
      permission: result.permission,
    });
    setPermission(result.permission);
    setScheduled(result.scheduled);
    setSaved(true);
  }

  async function advance() {
    if (!pager.atEnd) {
      pager.next();
      return;
    }
    // After a successful save the CTA becomes "Done" — leave instead of re-saving.
    if (saved) {
      leaveStage();
      return;
    }
    await save();
  }

  const selected = [
    workouts ? ('workouts' as const) : null,
    meals ? ('meals' as const) : null,
    health ? ('health' as const) : null,
  ].filter((item): item is 'workouts' | 'meals' | 'health' => item !== null);

  return (
    <Stage
      photo={reminders.backdrop(beat)}
      sex={profile?.sex}
      chapters={reminders.chapters}
      active={pager.index}
      copy={reminders.copy(beat, draft)}
      atStart={pager.atStart}
      onBack={pager.atStart ? leaveStage : pager.back}
      footer={<StageCTA id={`${beat}-${saved ? 'done' : 'save'}`} {...reminders.cta(beat, draft)} onPress={advance} />}
    >
      <Beat id={beat} direction={pager.direction}>
        {beat === 'nudges' ? (
          <>
            <MarqueeChoice
              label="Reminder types"
              options={NUDGES}
              value={selected}
              onChange={(value) => {
                if (value === 'workouts') edit(setWorkouts)(!workouts);
                else if (value === 'meals') edit(setMeals)(!meals);
                else edit(setHealth)(!health);
              }}
              multiple
            />
          </>
        ) : null}
        {beat === 'quietStart' ? (
          <NumberDial label="Quiet hours start" value={startMinutes} onChange={(minutes) => edit(setQuietStart)(formatClock(minutes))} placeholder={22 * 60} {...CLOCK} />
        ) : null}
        {beat === 'quietEnd' ? (
          <NumberDial label="Quiet hours end" value={endMinutes} onChange={(minutes) => edit(setQuietEnd)(formatClock(minutes))} placeholder={7 * 60} {...CLOCK} />
        ) : null}
      </Beat>
    </Stage>
  );
}

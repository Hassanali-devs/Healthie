import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { getCoachSettings, listDecisions, setCoachSetting, type CoachDecisionRow, type CoachNoteKind, type CoachSettings } from '@/src/data/coachCare';
import { syncCoachNotes } from '@/src/data/coachNotes';
import { todayISO } from '@/src/data/dates';
import { sense } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { MarqueeChoice, RecentLog, Stage, StageCTA, leaveStage, type ChoiceOption } from '@/src/ui/cinematic';

type Key = 'autoApply' | CoachNoteKind;

const OPTIONS: ChoiceOption<Key>[] = [
  { value: 'autoApply', label: 'Coach can update my plans', detail: 'Changes arrive in chat with Undo. Off: they arrive as suggestions to accept' },
  { value: 'morning', label: 'Morning message', detail: 'Today’s plan, fitted to how you slept and trained' },
  { value: 'after', label: 'After each session', detail: 'How it went and what’s next' },
  { value: 'missed', label: 'Missed sessions', detail: 'An evening note with a new day for it' },
  { value: 'changes', label: 'Plan changes', detail: 'A note each time the coach adjusts something' },
  { value: 'weighIn', label: 'Weekly weigh-in', detail: 'Only with a weight goal' },
  { value: 'weekly', label: 'Sunday review', detail: 'Your week, what changed, what’s next' },
];

const CHAPTERS = [{ id: 'coach', label: 'Coach' }];

const MORNING_TIMES = ['6:30', '7:00', '7:30', '8:00', '9:00'] as const;
const MORNING_OPTIONS: ChoiceOption<string>[] = MORNING_TIMES.map((time) => ({ value: time, label: time, detail: time === '7:30' ? 'The usual' : undefined }));
const clock = (at: { hour: number; minute: number }) => `${at.hour}:${String(at.minute).padStart(2, '0')}`;

const STATUS: Record<CoachDecisionRow['status'], string> = { applied: 'Done', suggested: 'Suggested', undone: 'Undone', declined: 'Declined' };

/** What the coach may change on its own and which messages it starts. Safety changes always come through. */
export default function CoachSettingsScreen() {
  const { db, account, profile } = useApp();
  const [settings, setSettings] = useState<CoachSettings | null>(null);
  const [log, setLog] = useState<CoachDecisionRow[]>([]);

  useFocusEffect(
    useCallback(() => {
      if (!db || !account) return;
      void Promise.all([getCoachSettings(db, account.id), listDecisions(db, account.id, 20)]).then(([next, decisions]) => {
        setSettings(next);
        setLog(decisions.reverse());
      });
    }, [db, account]),
  );

  const selected: Key[] = settings ? [...(settings.autoApply ? (['autoApply'] as Key[]) : []), ...OPTIONS.map((option) => option.value).filter((key): key is CoachNoteKind => key !== 'autoApply' && !settings.muted.includes(key))] : [];

  function toggle(key: Key) {
    if (!db || !account || !settings) return;
    void sense.play('select');
    if (key === 'autoApply') {
      const next = { ...settings, autoApply: !settings.autoApply };
      setSettings(next);
      void setCoachSetting(db, account.id, 'autoApply', next.autoApply);
      return;
    }
    const muted = settings.muted.includes(key) ? settings.muted.filter((item) => item !== key) : [...settings.muted, key];
    setSettings({ ...settings, muted });
    void setCoachSetting(db, account.id, 'muted', muted).then(() => syncCoachNotes(db, account.id));
  }

  function pickMorning(time: string) {
    if (!db || !account || !settings) return;
    const [hour, minute] = time.split(':').map(Number);
    const morningAt = { hour: hour ?? 7, minute: minute ?? 30 };
    void sense.play('select');
    setSettings({ ...settings, morningAt });
    void setCoachSetting(db, account.id, 'morningAt', morningAt).then(() => syncCoachNotes(db, account.id));
  }

  return (
    <Stage
      quiet
      photo="watch"
      sex={profile?.sex}
      chapters={CHAPTERS}
      active={0}
      copy={{
        key: 'coach.settings',
        eyebrow: 'Flex Coach',
        title: 'Your *coach.*',
        subtitle: 'Your coach keeps an eye on your weight, runs, sessions and check-ins, and adjusts your plans as you go.',
      }}
      onBack={leaveStage}
      footer={<StageCTA id="done" label="Done" onPress={leaveStage} />}
    >
      <MarqueeChoice label="Coach settings" options={OPTIONS} value={selected} onChange={toggle} multiple />
      {settings && !settings.muted.includes('morning') ? (
        <MarqueeChoice label="Morning message time" options={MORNING_OPTIONS} value={clock(settings.morningAt)} onChange={pickMorning} />
      ) : null}
      <RecentLog
        tone="exercise"
        limit={8}
        entries={log.map((row) => ({ id: row.id, title: row.reason.split(/(?<=\.)\s/)[0] ?? row.reason, detail: STATUS[row.status], localDate: todayISO(new Date(row.createdAt)) }))}
      />
    </Stage>
  );
}

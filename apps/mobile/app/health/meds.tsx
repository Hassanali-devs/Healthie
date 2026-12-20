import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { addMedCheckIn, listMedCheckIns, type MedCheckInRow } from '@/src/data/db';
import { formatDayMonth } from '@/src/data/dates';
import { sense } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { useLogDate } from '@/src/state/useLogDate';
import { FinePrint, RecentLog, Stage, StageCTA, StageLink, TagChoice, leaveStage } from '@/src/ui/cinematic';

const STATUSES: { value: MedCheckInRow['status']; label: string }[] = [
  { value: 'taken', label: 'Taken as planned' },
  { value: 'not_today', label: 'Not today' },
  { value: 'missed', label: 'Missed — will ask clinician' },
  { value: 'skipped_with_clinician', label: 'Clinician-directed skip' },
];

export default function MedsRhythmScreen() {
  const { db, account, profile, refresh } = useApp();
  const { past, logDate, dated } = useLogDate();
  const [status, setStatus] = useState<MedCheckInRow['status']>('taken');
  const [rows, setRows] = useState<MedCheckInRow[]>([]);
  const meds = profile?.medications ?? [];

  const load = useCallback(() => {
    if (!db || !account) return;
    listMedCheckIns(db, account.id, 14).then(setRows);
  }, [db, account]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function save() {
    if (!db || !account) return;
    await addMedCheckIn(db, account.id, {
      status,
      localDate: logDate(),
      note: 'Rhythm check-in only. No dosing advice.',
    });
    void sense.play('success');
    await refresh();
    if (past) return leaveStage();
    load();
  }

  return (
    <Stage
      photo="stage_meds"
      sex={profile?.sex}
      chapters={[{ id: 'meds', label: 'Meds rhythm' }]}
      active={0}
      copy={{
        key: 'meds',
        eyebrow: dated(meds.length ? 'Health map · meds on file' : 'Health map'),
        title: 'Meds *rhythm* check',
        subtitle: 'Timing habit only.',
      }}
      onBack={leaveStage}
      footer={<StageCTA id="meds" label="Save check-in" tone="commit" onPress={save} />}
      below={
        <>
          <RecentLog
            tone="recovery"
            entries={rows.map((row) => ({ id: row.id, title: STATUSES.find((item) => item.value === row.status)?.label ?? row.status, localDate: row.localDate }))}
          />
          <StageLink label="Edit medication list" onPress={() => router.push('/(onboarding)/medications')} />
          <StageLink label="Reminder settings" onPress={() => router.push('/settings/notifications')} />
        </>
      }
    >
      {meds.length ? (
        <Text style={{ color: 'rgba(255,255,255,0.7)', marginBottom: 12, lineHeight: 20 }}>
          On file: {meds.map((item) => item.name).slice(0, 4).join(', ')}
          {meds.length > 4 ? '…' : ''}. Clinician-owned.
        </Text>
      ) : (
        <Text style={{ color: 'rgba(255,255,255,0.55)', marginBottom: 12 }}>
          No meds on file yet — you can still log a rhythm habit, or add names in onboarding.
        </Text>
      )}

      <TagChoice
        label={past ? formatDayMonth(past) : 'Today'}
        options={STATUSES}
        value={[status]}
        onChange={(value) => setStatus(value as MedCheckInRow['status'])}
      />

      <FinePrint title="Hard boundary">
        Missed a dose? Ask your clinician or pharmacist — never change a prescription from this app.
      </FinePrint>
    </Stage>
  );
}

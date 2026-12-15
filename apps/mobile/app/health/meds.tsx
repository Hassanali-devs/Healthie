import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { addMedCheckIn, listMedCheckIns, type MedCheckInRow } from '@/src/data/db';
import { todayISO } from '@/src/data/dates';
import { sense } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { FinePrint, Stage, StageCTA, StageLink, TagChoice, leaveStage } from '@/src/ui/cinematic';

const STATUSES: { value: MedCheckInRow['status']; label: string }[] = [
  { value: 'taken', label: 'Taken as planned' },
  { value: 'not_today', label: 'Not today' },
  { value: 'missed', label: 'Missed — will ask clinician' },
  { value: 'skipped_with_clinician', label: 'Clinician-directed skip' },
];

export default function MedsRhythmScreen() {
  const { db, account, profile, refresh } = useApp();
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
      localDate: todayISO(),
      note: 'Rhythm check-in only. No dosing advice.',
    });
    void sense.play('success');
    await refresh();
    load();
  }

  return (
    <Stage
      photo="watch"
      chapters={[
        { id: 'meds', label: 'Meds rhythm' },
        { id: 'health', label: 'Health' },
      ]}
      active={0}
      copy={{
        key: 'meds',
        eyebrow: meds.length ? 'Health map · meds on file' : 'Health map',
        title: 'Meds *rhythm* check',
        subtitle: 'Timing habit only. FORMIQ never tells you to change, skip, or dose a medication.',
      }}
      onBack={leaveStage}
      footer={<StageCTA id="meds" label="Save check-in" tone="commit" onPress={save} />}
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
        label="Today"
        options={STATUSES}
        value={[status]}
        onChange={(value) => setStatus(value as MedCheckInRow['status'])}
      />

      <FinePrint title="Hard boundary">
        Missed a dose? Ask your clinician or pharmacist — never change a prescription from this app.
      </FinePrint>

      {rows.length ? (
        <View style={{ marginTop: 8, gap: 8 }}>
          <Text style={{ color: 'rgba(255,255,255,0.55)', fontWeight: '700', marginBottom: 4 }}>Recent</Text>
          {rows.slice(0, 5).map((row) => (
            <View key={row.id} style={styles.row}>
              <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>{row.localDate}</Text>
              <Text style={{ color: 'rgba(255,255,255,0.55)' }}>{row.status.replace(/_/g, ' ')}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <StageLink label="Edit medication list" onPress={() => router.push('/(onboarding)/medications')} />
      <StageLink label="Reminder settings" onPress={() => router.push('/settings/notifications')} />
    </Stage>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
});

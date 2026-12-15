import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { addSleepLog, listSleepLogs, type SleepRow } from '@/src/data/db';
import { todayISO } from '@/src/data/dates';
import { sense } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { BigInput, FinePrint, Stage, StageCTA, StageLink, TagChoice, leaveStage } from '@/src/ui/cinematic';

const QUALITY = [
  { value: '1', label: 'Rough' },
  { value: '2', label: 'Fair' },
  { value: '3', label: 'OK' },
  { value: '4', label: 'Good' },
  { value: '5', label: 'Great' },
];

export default function SleepScreen() {
  const { db, account, refresh } = useApp();
  const [hours, setHours] = useState('');
  const [quality, setQuality] = useState('3');
  const [rows, setRows] = useState<SleepRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!db || !account) return;
    listSleepLogs(db, account.id, 12).then(setRows);
  }, [db, account]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function save() {
    if (!db || !account) return;
    const value = Number(hours);
    if (!Number.isFinite(value) || value < 0 || value > 16) {
      setError('Enter last night’s sleep in hours (0–16).');
      return;
    }
    setError(null);
    await addSleepLog(db, account.id, {
      hours: Math.round(value * 10) / 10,
      quality: Number(quality) || 3,
      localDate: todayISO(),
      note: 'Self-report. Not a wearable sleep stage import.',
    });
    void sense.play('success');
    await refresh();
    setHours('');
    load();
  }

  return (
    <Stage
      photo="sleep"
      chapters={[
        { id: 'sleep', label: 'Sleep' },
        { id: 'health', label: 'Health' },
      ]}
      active={0}
      copy={{
        key: 'sleep',
        eyebrow: 'Health map · vitals',
        title: 'How did you *sleep*?',
        subtitle: 'Self-report only. We never invent wearable sleep stages.',
      }}
      onBack={leaveStage}
      footer={
        <StageCTA
          id="sleep"
          label={hours.trim() ? 'Save night' : 'Enter hours'}
          tone={hours.trim() ? 'commit' : 'skip'}
          onPress={save}
          disabled={!hours.trim()}
        />
      }
    >
      <BigInput label="Hours" value={hours} onChangeText={setHours} placeholder="7.5" keyboardType="decimal-pad" maxLength={4} />
      <TagChoice label="Felt like" options={QUALITY} value={[quality]} onChange={(value) => setQuality(value)} />
      {error ? <Text style={{ color: '#FFB84D', marginBottom: 8 }}>{error}</Text> : null}
      <FinePrint title="Lifestyle signal">
        Sleep logs help coaching tone intensity — they are not a medical sleep study.
      </FinePrint>

      {rows.length ? (
        <View style={{ marginTop: 8, gap: 8 }}>
          <Text style={{ color: 'rgba(255,255,255,0.55)', fontWeight: '700', marginBottom: 4 }}>Recent</Text>
          {rows.slice(0, 5).map((row) => (
            <View key={row.id} style={styles.row}>
              <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>{row.hours} h</Text>
              <Text style={{ color: 'rgba(255,255,255,0.55)' }}>Q{row.quality}/5</Text>
            </View>
          ))}
        </View>
      ) : null}

      <StageLink label="Blood pressure" onPress={() => router.push('/health/bp')} />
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

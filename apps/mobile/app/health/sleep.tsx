import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { addSleepLog, listSleepLogs, type SleepRow } from '@/src/data/db';
import { todayISO } from '@/src/data/dates';
import { sense } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { NumberDial, RecentLog, Stage, StageCTA, StageError, StageLink, TagChoice, leaveStage } from '@/src/ui/cinematic';

const QUALITY = [
  { value: '1', label: 'Rough' },
  { value: '2', label: 'Fair' },
  { value: '3', label: 'OK' },
  { value: '4', label: 'Good' },
  { value: '5', label: 'Great' },
];

export default function SleepScreen() {
  const { db, account, refresh, profile } = useApp();
  const [hours, setHours] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);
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
    if (hours === null || hours < 0 || hours > 16) {
      setError('Enter last night’s sleep in hours (0–16).');
      return;
    }
    setError(null);
    await addSleepLog(db, account.id, {
      hours: Math.round(hours * 10) / 10,
      quality: Number(quality) || 3,
      localDate: todayISO(),
      note: 'Self-report. Not a wearable sleep stage import.',
    });
    void sense.play('success');
    await refresh();
    setHours(null);
    setSaved(true);
    load();
  }

  return (
    <Stage
      photo="sleep"
      sex={profile?.sex}
      chapters={[
        { id: 'sleep', label: 'Sleep' },
        { id: 'health', label: 'Health' },
      ]}
      active={0}
      copy={{
        key: 'sleep',
        eyebrow: 'Health map · vitals',
        title: 'How did you *sleep*?',
      }}
      onBack={leaveStage}
      footer={
        <>
          <StageError message={error ?? undefined} />
          <StageCTA
            id="sleep"
            label={hours !== null ? `Log ${hours} h` : saved ? 'Night saved' : 'Set your hours'}
            tone={hours === null ? 'skip' : 'commit'}
            onPress={save}
            disabled={hours === null}
          />
        </>
      }
      below={
        <>
          <RecentLog
            tone="sleep"
            entries={rows.map((row) => ({ id: row.id, title: `${row.hours} h`, detail: QUALITY.find((item) => item.value === String(row.quality))?.label, localDate: row.localDate }))}
          />
          <StageLink label="Blood pressure" onPress={() => router.push('/health/bp')} />
        </>
      }
    >
      <NumberDial
        card={{ title: 'Hours slept' }}
        label="Hours slept"
        value={hours}
        onChange={(next) => {
          setError(null);
          setHours(next);
        }}
        min={0}
        max={16}
        step={0.1}
        placeholder={7.5}
        unit="h"
        spacing={10}
        tickEvery={0.5}
        majorEvery={1}
        labelEvery={1}
      />
      <View style={{ height: 18 }} />
      <TagChoice label="Felt like" options={QUALITY} value={[quality]} onChange={(value) => setQuality(value)} />
    </Stage>
  );
}

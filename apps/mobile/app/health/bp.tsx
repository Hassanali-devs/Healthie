import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { addBpLog, listBpLogs, type BpRow } from '@/src/data/db';
import { sense } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { useLogDate } from '@/src/state/useLogDate';
import { FinePrint, NumberDial, ReadingTiles, RecentLog, Stage, StageCTA, StageError, StageLink, TagChoice, leaveStage } from '@/src/ui/cinematic';

const CONTEXTS = [
  { value: 'home', label: 'Home' },
  { value: 'clinic', label: 'Clinic' },
  { value: 'morning', label: 'Morning' },
  { value: 'evening', label: 'Evening' },
];

export default function BloodPressureScreen() {
  const { db, account, refresh } = useApp();
  const { past, logDate, dated } = useLogDate();
  const [systolic, setSystolic] = useState<number | null>(null);
  const [diastolic, setDiastolic] = useState<number | null>(null);
  const [active, setActive] = useState<'systolic' | 'diastolic'>('systolic');
  const [saved, setSaved] = useState(false);
  const [context, setContext] = useState('home');
  const [rows, setRows] = useState<BpRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!db || !account) return;
    listBpLogs(db, account.id, 12).then(setRows);
  }, [db, account]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function save() {
    if (!db || !account) return;
    if (systolic === null || diastolic === null) {
      setError('Set both numbers, e.g. 120 / 80.');
      return;
    }
    if (diastolic >= systolic) {
      setError('Diastolic should be lower than systolic.');
      return;
    }
    setError(null);
    await addBpLog(db, account.id, {
      systolic,
      diastolic,
      context,
      localDate: logDate(),
      note: 'Manual cuff entry. Not a wearable import.',
    });
    void sense.play('success');
    await refresh();
    if (past) return leaveStage();
    setSystolic(null);
    setDiastolic(null);
    setActive('systolic');
    setSaved(true);
    load();
  }

  const ready = systolic !== null && diastolic !== null;
  const last = rows[0];

  return (
    <Stage
      photo="cond_pressure"
      chapters={[{ id: 'bp', label: 'Blood pressure' }]}
      active={0}
      copy={{
        key: 'bp',
        eyebrow: dated('Health map · vitals'),
        title: 'Log *blood pressure*',
        subtitle: 'Home cuff reading.',
      }}
      onBack={leaveStage}
      footer={
        <>
          <StageError message={error ?? undefined} />
          <StageCTA
            id="bp"
            label={ready ? `Log ${systolic}/${diastolic}` : saved && systolic === null && diastolic === null ? 'Reading saved' : 'Set both numbers'}
            tone={ready ? 'commit' : 'skip'}
            onPress={save}
            disabled={!ready}
          />
        </>
      }
      below={
        <>
          <RecentLog
            tone="heart"
            entries={rows.map((row) => ({ id: row.id, title: `${row.systolic}/${row.diastolic} mmHg`, detail: CONTEXTS.find((item) => item.value === row.context)?.label, localDate: row.localDate }))}
          />
          <StageLink label="Sleep log" onPress={() => router.push('/health/sleep')} />
        </>
      }
    >
      <ReadingTiles
        label="Reading to set"
        active={active}
        onSelect={setActive}
        readings={[
          { key: 'systolic', label: 'Systolic', value: systolic === null ? null : String(systolic), unit: 'mmHg', hint: last ? `Last ${last.systolic}` : 'Top number' },
          { key: 'diastolic', label: 'Diastolic', value: diastolic === null ? null : String(diastolic), unit: 'mmHg', hint: last ? `Last ${last.diastolic}` : 'Bottom number' },
        ]}
      />
      {active === 'systolic' ? (
        <NumberDial
          key="systolic"
          card={{ title: 'Systolic' }}
          label="Systolic pressure"
          value={systolic}
          onChange={(next) => {
            setError(null);
            setSystolic(next);
          }}
          min={70}
          max={250}
          placeholder={last?.systolic ?? 120}
          unit="mmHg"
          spacing={8}
          majorEvery={5}
          labelEvery={10}
        />
      ) : (
        <NumberDial
          key="diastolic"
          card={{ title: 'Diastolic' }}
          label="Diastolic pressure"
          value={diastolic}
          onChange={(next) => {
            setError(null);
            setDiastolic(next);
          }}
          min={40}
          max={150}
          placeholder={last?.diastolic ?? 80}
          unit="mmHg"
          spacing={8}
          majorEvery={5}
          labelEvery={10}
        />
      )}
      <View style={{ height: 18 }} />
      <TagChoice label="Context" options={CONTEXTS} value={[context]} onChange={(value) => setContext(value)} />
      <FinePrint title="Not a medical device">
        FLEX will not interpret this as hypertension diagnosis or change medication. Share trends with your clinician.
      </FinePrint>
    </Stage>
  );
}

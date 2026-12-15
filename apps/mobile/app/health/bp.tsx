import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { addBpLog, listBpLogs, type BpRow } from '@/src/data/db';
import { todayISO } from '@/src/data/dates';
import { sense } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { BigInput, FinePrint, Stage, StageCTA, StageLink, TagChoice, leaveStage } from '@/src/ui/cinematic';

const CONTEXTS = [
  { value: 'home', label: 'Home' },
  { value: 'clinic', label: 'Clinic' },
  { value: 'morning', label: 'Morning' },
  { value: 'evening', label: 'Evening' },
];

export default function BloodPressureScreen() {
  const { db, account, refresh } = useApp();
  const [systolic, setSystolic] = useState('');
  const [diastolic, setDiastolic] = useState('');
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
    const sys = Number(systolic);
    const dia = Number(diastolic);
    if (!Number.isFinite(sys) || sys < 70 || sys > 250 || !Number.isFinite(dia) || dia < 40 || dia > 150) {
      setError('Enter a home cuff reading in a plausible range (e.g. 120 / 80).');
      return;
    }
    if (dia >= sys) {
      setError('Diastolic should be lower than systolic.');
      return;
    }
    setError(null);
    await addBpLog(db, account.id, {
      systolic: Math.round(sys),
      diastolic: Math.round(dia),
      context,
      localDate: todayISO(),
      note: 'Manual cuff entry. Not a wearable import.',
    });
    void sense.play('success');
    await refresh();
    setSystolic('');
    setDiastolic('');
    load();
  }

  const ready = systolic.trim() && diastolic.trim();

  return (
    <Stage
      photo="watch"
      chapters={[
        { id: 'bp', label: 'Blood pressure' },
        { id: 'health', label: 'Health' },
      ]}
      active={0}
      copy={{
        key: 'bp',
        eyebrow: 'Health map · vitals',
        title: 'Log *blood pressure*',
        subtitle: 'Home cuff only. Stored on this device. Never used to diagnose or change meds.',
      }}
      onBack={leaveStage}
      footer={
        <StageCTA
          id="bp"
          label={ready ? 'Save reading' : 'Enter both numbers'}
          tone={ready ? 'commit' : 'skip'}
          onPress={save}
          disabled={!ready}
        />
      }
    >
      <BigInput label="Systolic" value={systolic} onChangeText={setSystolic} placeholder="120" keyboardType="number-pad" maxLength={3} />
      <BigInput label="Diastolic" value={diastolic} onChangeText={setDiastolic} placeholder="80" keyboardType="number-pad" maxLength={3} />
      <TagChoice label="Context" options={CONTEXTS} value={[context]} onChange={(value) => setContext(value)} />
      {error ? <Text style={{ color: '#FFB84D', marginBottom: 8 }}>{error}</Text> : null}
      <FinePrint title="Not a medical device">
        FORMIQ will not interpret this as hypertension diagnosis or change medication. Share trends with your clinician.
      </FinePrint>

      {rows.length ? (
        <View style={{ marginTop: 8, gap: 8 }}>
          <Text style={{ color: 'rgba(255,255,255,0.55)', fontWeight: '700', marginBottom: 4 }}>Recent</Text>
          {rows.slice(0, 5).map((row) => (
            <View key={row.id} style={styles.row}>
              <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>
                {row.systolic}/{row.diastolic}
              </Text>
              <Text style={{ color: 'rgba(255,255,255,0.55)' }}>{row.context}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <StageLink label="Sleep log" onPress={() => router.push('/health/sleep')} />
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

import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { addGlucoseLog, listGlucoseLogs, type GlucoseRow } from '@/src/data/db';
import { todayISO } from '@/src/data/dates';
import { sense } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { BigInput, FinePrint, Stage, StageCTA, StageLink, TagChoice, leaveStage } from '@/src/ui/cinematic';

const CONTEXTS = [
  { value: 'fasting', label: 'Fasting' },
  { value: 'before_meal', label: 'Before meal' },
  { value: 'after_meal', label: 'After meal' },
  { value: 'bedtime', label: 'Bedtime' },
  { value: 'fingerstick', label: 'Other' },
];

export default function GlucoseScreen() {
  const { db, account, profile, refresh } = useApp();
  const [mgDl, setMgDl] = useState('');
  const [context, setContext] = useState('fingerstick');
  const [rows, setRows] = useState<GlucoseRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const diabetesAware = (profile?.conditionIds ?? []).some((id) => id === 'type2_diabetes' || id === 'prediabetes');

  const load = useCallback(() => {
    if (!db || !account) return;
    listGlucoseLogs(db, account.id, 12).then(setRows);
  }, [db, account]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function save() {
    if (!db || !account) return;
    const value = Number(mgDl);
    if (!Number.isFinite(value) || value < 40 || value > 600) {
      setError('Enter a fingerstick value between 40 and 600 mg/dL.');
      return;
    }
    setError(null);
    await addGlucoseLog(db, account.id, {
      mgDl: Math.round(value),
      context,
      localDate: todayISO(),
      note: 'Manual entry. Not a CGM import.',
    });
    void sense.play('success');
    await refresh();
    setMgDl('');
    load();
  }

  return (
    <Stage
      photo="watch"
      chapters={[
        { id: 'glucose', label: 'Glucose' },
        { id: 'health', label: 'Health' },
      ]}
      active={0}
      copy={{
        key: 'glucose',
        eyebrow: diabetesAware ? 'Health map · diabetes-aware' : 'Health map',
        title: 'Log a *glucose* reading',
        subtitle: 'Manual fingerstick only. Stored on this device. Never used to dose insulin.',
      }}
      onBack={leaveStage}
      footer={
        <StageCTA
          id="glucose"
          label={mgDl.trim() ? 'Save reading' : 'Enter a value'}
          tone={mgDl.trim() ? 'commit' : 'skip'}
          onPress={save}
          disabled={!mgDl.trim()}
        />
      }
    >
      <BigInput label="mg/dL" value={mgDl} onChangeText={setMgDl} placeholder="120" keyboardType="number-pad" maxLength={3} />
      <TagChoice label="Context" options={CONTEXTS} value={[context]} onChange={(value) => setContext(value)} />
      {error ? <Text style={{ color: '#FFB84D', marginBottom: 8 }}>{error}</Text> : null}
      <FinePrint title="Not a medical device">
        FORMIQ will not interpret this as a diagnosis or change medication. Share trends with your clinician.
      </FinePrint>

      {rows.length ? (
        <View style={{ marginTop: 8, gap: 8 }}>
          <Text style={{ color: 'rgba(255,255,255,0.55)', fontWeight: '700', marginBottom: 4 }}>Recent</Text>
          {rows.slice(0, 5).map((row) => (
            <View key={row.id} style={styles.row}>
              <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>{Math.round(row.mgDl)} mg/dL</Text>
              <Text style={{ color: 'rgba(255,255,255,0.55)' }}>{row.context.replace('_', ' ')}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <StageLink label="Health connections" onPress={() => router.push('/settings/health')} />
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

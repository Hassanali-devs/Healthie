import { displayGlucose, glucoseToMgDl, glucoseUnitLabel } from '@flex/fitness-engine';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { addGlucoseLog, listGlucoseLogs, type GlucoseRow } from '@/src/data/db';
import { sense } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { useLogDate } from '@/src/state/useLogDate';
import { FinePrint, NumberDial, RecentLog, Stage, StageCTA, StageError, StageLink, TagChoice, leaveStage } from '@/src/ui/cinematic';
import { UnitSwitch } from '@/src/units/UnitSwitch';
import { formatGlucoseLabel } from '@/src/units/prefs';
import { useUnits } from '@/src/units/useUnits';

const CONTEXTS = [
  { value: 'fasting', label: 'Fasting' },
  { value: 'before_meal', label: 'Before meal' },
  { value: 'after_meal', label: 'After meal' },
  { value: 'bedtime', label: 'Bedtime' },
  { value: 'fingerstick', label: 'Other' },
];

export default function GlucoseScreen() {
  const { db, account, profile, refresh } = useApp();
  const { past, logDate, dated } = useLogDate();
  const units = useUnits();
  const unit = units.glucoseUnit;
  const mmol = unit === 'mmol';
  // Always mg/dL, so flipping the unit back and forth never shifts the value.
  const [mgDl, setMgDl] = useState<number | null>(null);
  const reading = mgDl === null ? null : displayGlucose(mgDl, unit);
  const [saved, setSaved] = useState(false);
  const [context, setContext] = useState('fingerstick');
  const [rows, setRows] = useState<GlucoseRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const diabetesAware = (profile?.conditionIds ?? []).some((id) => id === 'type2_diabetes' || id === 'prediabetes');
  const label = glucoseUnitLabel(unit);

  const load = useCallback(() => {
    if (!db || !account) return;
    listGlucoseLogs(db, account.id, 12).then(setRows);
  }, [db, account]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function save() {
    if (!db || !account) return;
    if (mgDl === null || mgDl < 40 || mgDl > 600) {
      setError(`Enter a fingerstick value between ${displayGlucose(40, unit)} and ${displayGlucose(600, unit)} ${label}.`);
      return;
    }
    setError(null);
    await addGlucoseLog(db, account.id, {
      mgDl,
      context,
      localDate: logDate(),
      note: 'Manual entry. Not a CGM import.',
    });
    void sense.play('success');
    await refresh();
    if (past) return leaveStage();
    setMgDl(null);
    setSaved(true);
    load();
  }

  const unitSwitch = (
    <UnitSwitch
      label="Glucose unit"
      value={unit}
      options={[{ value: 'mgdl', label: 'mg/dL' }, { value: 'mmol', label: 'mmol/L' }]}
      onChange={(next) => void units.patchUnits({ glucoseUnit: next })}
    />
  );

  return (
    <Stage
      photo="cond_prediabetes"
      chapters={[{ id: 'glucose', label: 'Glucose' }]}
      active={0}
      copy={{
        key: 'glucose',
        eyebrow: dated(diabetesAware ? 'Health map · diabetes-aware' : 'Health map'),
        title: 'Log a *glucose* reading',
        subtitle: 'Manual fingerstick reading.',
      }}
      onBack={leaveStage}
      footer={
        <>
          <StageError message={error ?? undefined} />
          <StageCTA
            id="glucose"
            label={reading !== null ? `Log ${reading} ${label}` : saved ? 'Reading saved' : 'Set your reading'}
            tone={reading === null ? 'skip' : 'commit'}
            onPress={save}
            disabled={reading === null}
          />
        </>
      }
      below={
        <>
          <RecentLog
            tone="glucose"
            entries={rows.map((row) => ({ id: row.id, title: formatGlucoseLabel(row.mgDl, unit), detail: CONTEXTS.find((item) => item.value === row.context)?.label, localDate: row.localDate }))}
          />
          <StageLink label="Health connections" onPress={() => router.push('/settings/health')} />
        </>
      }
    >
      <NumberDial
        card={{ title: 'Glucose', unitSwitch }}
        key={unit}
        label={mmol ? 'Glucose in millimoles per liter' : 'Glucose in milligrams per deciliter'}
        value={reading}
        onChange={(next) => {
          setError(null);
          setMgDl(glucoseToMgDl(next, unit));
        }}
        min={mmol ? 2.2 : 40}
        max={mmol ? 33.3 : 600}
        step={mmol ? 0.1 : 1}
        placeholder={rows[0] ? displayGlucose(rows[0].mgDl, unit) : mmol ? 6.7 : 120}
        unit={label}
        spacing={mmol ? 10 : 8}
        majorEvery={mmol ? 1 : 5}
        labelEvery={mmol ? 2 : 10}
      />
      <View style={{ height: 18 }} />
      <TagChoice label="Context" options={CONTEXTS} value={[context]} onChange={(value) => setContext(value)} />
      <FinePrint title="Not a medical device">
        FLEX will not interpret this as a diagnosis or change medication. Share trends with your clinician.
      </FinePrint>
    </Stage>
  );
}

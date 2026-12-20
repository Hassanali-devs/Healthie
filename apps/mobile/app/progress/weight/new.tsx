import { useEffect, useState } from 'react';
import { addWeight, listWeights, type WeightRow } from '@/src/data/db';
import { stampOn } from '@/src/data/dates';
import { sense } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { useLogDate } from '@/src/state/useLogDate';
import { NumberDial, RecentLog, Stage, StageCTA, StageError, formatWeight, leaveStage, weighIn } from '@/src/ui/cinematic';
import { UnitSwitch } from '@/src/units/UnitSwitch';
import { displayWeight, toKg } from '@/src/units/prefs';
import { useUnits } from '@/src/units/useUnits';

const CHAPTERS = [{ id: 'weigh', label: 'Weigh-in' }];

export default function LogWeight() {
  const { db, account, profile, coachWatch } = useApp();
  const { logDate, dated } = useLogDate();
  const units = useUnits();
  const unit = units.weightUnit;
  // Always kg, so flipping the unit back and forth never shifts the value.
  const [weightKg, setWeightKg] = useState<number | null>(null);
  const [rows, setRows] = useState<WeightRow[]>([]);
  const lastKg = rows[0]?.weightKg ?? null;
  const [error, setError] = useState<string | null>(null);
  const toDisplay = (kg: number) => displayWeight(kg, unit);
  const value = weightKg === null ? null : toDisplay(weightKg);

  useEffect(() => {
    if (!db || !account) return;
    listWeights(db, account.id).then((logged) => {
      const newest = [...logged].reverse();
      setRows(newest);
      const start = newest[0]?.weightKg ?? profile?.weightKg ?? null;
      if (start !== null) setWeightKg((current) => current ?? start);
    });
  }, [db, account]);

  async function save() {
    if (!db || !account || weightKg === null) return;
    try {
      const date = logDate();
      const result = await addWeight(db, account.id, weightKg, stampOn(date), date);
      if (!result.ok) return setError(result.reason);
      coachWatch('weight');
      void sense.play('success');
      leaveStage();
    } catch {
      setError('Enter a weight greater than zero.');
    }
  }

  const unitSwitch = (
    <UnitSwitch
      label="Weight unit"
      value={unit}
      options={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]}
      onChange={(next) => void units.patchUnits({ weightUnit: next })}
    />
  );

  const copy = weighIn.copy(unit, lastKg === null ? null : formatWeight(lastKg, unit));

  return (
    <Stage
      photo="stage_weigh"
      sex={profile?.sex}
      chapters={CHAPTERS}
      active={0}
      copy={{ ...copy, eyebrow: dated(copy.eyebrow) }}
      onBack={leaveStage}
      footer={
        <>
          <StageError message={error ?? undefined} />
          <StageCTA
            id="weigh"
            label={value === null ? 'Set your weight' : `Log ${value} ${unit}`}
            tone={value === null ? 'skip' : 'commit'}
            disabled={value === null}
            onPress={save}
          />
        </>
      }
      below={rows.length ? <RecentLog tone="weight" entries={rows.map((row) => ({ id: row.id, title: `${toDisplay(row.weightKg)} ${unit}`, localDate: row.localDate }))} /> : undefined}
    >
      {unit === 'lb' ? (
        <NumberDial
          card={{ title: 'Weight', unitSwitch }}
          label="Weight in pounds"
          value={value}
          onChange={(next) => {
            setError(null);
            setWeightKg(toKg(next, unit));
          }}
          min={66}
          max={550}
          step={0.2}
          placeholder={lastKg ? toDisplay(lastKg) : 155}
          unit="lb"
          spacing={6}
          tickEvery={1}
          majorEvery={5}
          labelEvery={5}
        />
      ) : (
        <NumberDial
          card={{ title: 'Weight', unitSwitch }}
          label="Weight in kilograms"
          value={value}
          onChange={(next) => {
            setError(null);
            setWeightKg(toKg(next, unit));
          }}
          min={30}
          max={250}
          step={0.1}
          placeholder={lastKg ? toDisplay(lastKg) : 70}
          unit="kg"
          spacing={6}
          tickEvery={0.5}
          majorEvery={1}
          labelEvery={1}
        />
      )}
    </Stage>
  );
}

import { kgToLb, roundTo, toKg } from '@formiq/fitness-engine';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { addWeight, listWeights } from '@/src/data/db';
import { todayISO } from '@/src/data/dates';
import { sense } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { FinePrint, NumberDial, Stage, StageCTA, StageError, formatWeight, leaveStage, weighIn } from '@/src/ui/cinematic';

const CHAPTERS = [{ id: 'weigh', label: 'Weigh-in' }];

export default function LogWeight() {
  const { db, account, profile } = useApp();
  const unit = profile?.unitSystem ?? 'metric';
  const [value, setValue] = useState<number | null>(null);
  const [lastKg, setLastKg] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const toDisplay = (kg: number) => (unit === 'imperial' ? roundTo(kgToLb(kg), 1) : roundTo(kg, 1));
  const unitLabel = unit === 'imperial' ? 'lb' : 'kg';

  useEffect(() => {
    if (!db || !account) return;
    listWeights(db, account.id).then((rows) => {
      const last = rows[rows.length - 1]?.weightKg ?? null;
      setLastKg(last);
      const start = last ?? profile?.weightKg ?? null;
      if (start !== null) setValue((current) => current ?? toDisplay(start));
    });
  }, [db, account]);

  async function save() {
    if (!db || !account) return;
    try {
      const weightKg = toKg(Number(value), unit);
      const loggedAt = new Date().toISOString();
      const result = await addWeight(db, account.id, weightKg, loggedAt, todayISO());
      if (!result.ok) return setError(result.reason);
      void sense.play('success');
      router.back();
    } catch {
      setError('Enter a weight greater than zero.');
    }
  }

  return (
    <Stage
      photo="watch"
      chapters={CHAPTERS}
      active={0}
      copy={weighIn.copy(unit, lastKg === null ? null : formatWeight(lastKg, unit))}
      onBack={leaveStage}
      footer={
        <>
          <StageError message={error ?? undefined} />
          <StageCTA
            id="weigh"
            label={value === null ? 'Set your weight' : `Log ${value} ${unitLabel}`}
            tone={value === null ? 'skip' : 'commit'}
            disabled={value === null}
            onPress={save}
          />
        </>
      }
    >
      {unit === 'imperial' ? (
        <NumberDial
          label="Weight in pounds"
          value={value}
          onChange={(next) => {
            setError(null);
            setValue(next);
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
          label="Weight in kilograms"
          value={value}
          onChange={(next) => {
            setError(null);
            setValue(next);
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
      <FinePrint title="Health write-back is off">This entry stays on the device. It is not written to Apple Health or Health Connect.</FinePrint>
    </Stage>
  );
}

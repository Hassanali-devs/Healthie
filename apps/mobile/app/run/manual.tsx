import { distanceToMeters, displayDistance } from '@flex/fitness-engine';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { saveManualRun } from '@/src/run/db';
import { sense } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { useLogDate } from '@/src/state/useLogDate';
import { BigInput, NumberDial, ReadingTiles, Stage, StageCTA, StageError, leaveStage } from '@/src/ui/cinematic';
import { UnitSwitch } from '@/src/units/UnitSwitch';
import { useUnits } from '@/src/units/useUnits';

const CHAPTERS = [{ id: 'manual', label: 'Manual run' }];

function paceLabel(distance: number, min: number, unit: string) {
  const seconds = Math.round((min * 60) / distance);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} /${unit}`;
}

export default function ManualRun() {
  const { db, account } = useApp();
  const { logDate, dated } = useLogDate();
  /** The plan opens this page with the distance that was planned. */
  const { km } = useLocalSearchParams<{ km?: string }>();
  const units = useUnits();
  const unit = units.distanceUnit;
  // Always meters, so flipping the unit back and forth never shifts the value.
  const [meters, setMeters] = useState<number | null>(Number(km) > 0 ? Number(km) * 1000 : null);
  const distance = meters === null ? null : Number(displayDistance(meters, unit));
  const [min, setMin] = useState<number | null>(null);
  const [notes, setNotes] = useState('');
  const [active, setActive] = useState<'km' | 'min'>(Number(km) > 0 ? 'min' : 'km');
  const [error, setError] = useState<string | null>(null);
  const ready = distance !== null && min !== null;

  async function save() {
    if (!db || !account || meters === null || distance === null || min === null) return;
    try {
      await saveManualRun(db, account.id, {
        localDate: logDate(),
        distanceM: Math.round(meters),
        durationMs: min * 60_000,
        title: notes.trim() || `Manual · ${distance.toFixed(2)} ${unit}`,
      });
    } catch {
      return setError('That didn’t save. Please try again.');
    }
    void sense.play('success');
    leaveStage();
  }

  const unitSwitch = (
    <UnitSwitch
      label="Distance unit"
      value={unit}
      options={[{ value: 'km', label: 'km' }, { value: 'mi', label: 'mi' }]}
      onChange={(next) => void units.patchUnits({ distanceUnit: next })}
    />
  );

  return (
    <Stage
      photo="progress_runs"
      chapters={CHAPTERS}
      active={0}
      copy={{ key: 'manual', eyebrow: dated('Run log'), title: 'Add a *run*', subtitle: ready ? `Pace ${paceLabel(distance!, min!, unit)}` : 'Distance and time only, no GPS route.' }}
      onBack={leaveStage}
      footer={
        <>
          <StageError message={error ?? undefined} />
          <StageCTA id="manual" label={ready ? `Log ${distance} ${unit} in ${min} min` : 'Set distance and time'} tone={ready ? 'commit' : 'skip'} disabled={!ready} onPress={save} />
        </>
      }
    >
      <ReadingTiles
        label="Value to set"
        active={active}
        onSelect={setActive}
        readings={[
          { key: 'km', label: 'Distance', value: distance === null ? null : String(distance), unit },
          { key: 'min', label: 'Time', value: min === null ? null : String(min), unit: 'min' },
        ]}
      />
      {active === 'km' ? (
        <NumberDial card={{ title: 'Distance', unitSwitch }} key={unit} label={`Distance in ${unit === 'mi' ? 'miles' : 'kilometers'}`} value={distance} onChange={(next) => setMeters(distanceToMeters(next, unit))} min={0.05} max={unit === 'mi' ? 62 : 100} step={0.05} placeholder={unit === 'mi' ? 3 : 5} unit={unit} spacing={6} tickEvery={0.25} majorEvery={1} labelEvery={1} />
      ) : (
        <NumberDial card={{ title: 'Time' }} key="min" label="Time in minutes" value={min} onChange={setMin} min={1} max={900} placeholder={30} unit="min" spacing={8} majorEvery={5} labelEvery={10} />
      )}
      <View style={{ height: 14 }} />
      <BigInput label="Run name, optional" value={notes} onChangeText={setNotes} placeholder="Name it (optional)" maxLength={60} returnKeyType="done" />
    </Stage>
  );
}

import { displayLength, lengthToCm, roundTo } from '@flex/fitness-engine';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { addMeasurement, listMeasurements } from '@/src/data/db';
import { sense } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { useLogDate } from '@/src/state/useLogDate';
import { NumberDial, ReadingTiles, RecentLog, Stage, StageCTA, StageError, leaveStage } from '@/src/ui/cinematic';
import { UnitSwitch } from '@/src/units/UnitSwitch';
import { useUnits } from '@/src/units/useUnits';

type Spot = 'waistCm' | 'chestCm' | 'hipsCm';
type Row = Awaited<ReturnType<typeof listMeasurements>>[number];
type Draft = Record<Spot, number | null>;

const SPOTS: { key: Spot; label: string; startCm: number }[] = [
  { key: 'waistCm', label: 'Waist', startCm: 82 },
  { key: 'chestCm', label: 'Chest', startCm: 98 },
  { key: 'hipsCm', label: 'Hips', startCm: 98 },
];
const CHAPTERS = [{ id: 'tape', label: 'Measurements' }];
const EMPTY: Draft = { waistCm: null, chestCm: null, hipsCm: null };

export default function Measurements() {
  const { db, account, profile } = useApp();
  const { past, logDate, dated } = useLogDate();
  const units = useUnits();
  const unit = units.lengthUnit;
  const imperial = unit === 'in';
  // Always cm, so flipping the unit back and forth never shifts a value.
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [active, setActive] = useState<Spot>('waistCm');
  const [rows, setRows] = useState<Row[]>([]);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toDisplay = (cm: number) => displayLength(cm, unit);
  const shown = (spot: Spot) => (draft[spot] === null ? null : toDisplay(draft[spot]));

  const load = useCallback(async () => {
    if (db && account) setRows(await listMeasurements(db, account.id));
  }, [db, account]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const lastOf = (spot: Spot) => {
    const cm = rows.find((row) => row[spot] !== null)?.[spot] ?? null;
    return cm === null ? null : toDisplay(cm);
  };

  function hint(spot: Spot) {
    const last = lastOf(spot);
    const value = shown(spot);
    if (last === null) return value === null ? 'Optional' : 'First entry';
    if (value === null) return `Last ${last}`;
    const change = roundTo(value - last, 1);
    return change === 0 ? 'No change' : `${change > 0 ? '+' : '−'}${Math.abs(change)} ${unit}`;
  }

  const count = SPOTS.filter((spot) => draft[spot.key] !== null).length;
  const spot = SPOTS.find((item) => item.key === active) ?? SPOTS[0]!;

  async function save() {
    if (!db || !account || !count) return;
    try {
      await addMeasurement(db, account.id, logDate(), draft);
      void sense.play('success');
      if (past) return leaveStage();
      setDraft(EMPTY);
      setActive('waistCm');
      setSaved(true);
      await load();
    } catch {
      setError('That didn’t save. Please try again.');
    }
  }

  const entries = rows.flatMap((row) => {
    const parts = SPOTS.flatMap((item) => {
      const cm = row[item.key];
      return cm === null ? [] : [`${item.label} ${toDisplay(cm)}`];
    });
    return parts.length ? [{ id: row.id, title: parts.join(' · '), detail: imperial ? 'Inches' : 'Centimeters', localDate: row.localDate }] : [];
  });

  const unitSwitch = (
    <UnitSwitch
      label="Length unit"
      value={unit}
      options={[{ value: 'cm', label: 'cm' }, { value: 'in', label: 'in' }]}
      onChange={(next) => void units.patchUnits({ lengthUnit: next })}
    />
  );

  return (
    <Stage
      photo="stage_measure"
      sex={profile?.sex}
      chapters={CHAPTERS}
      active={0}
      copy={{ key: 'tape', eyebrow: dated('Body measurements'), title: 'Tape *check*', subtitle: 'Set one or all three.' }}
      onBack={leaveStage}
      footer={
        <>
          <StageError message={error ?? undefined} />
          <StageCTA
            id="tape"
            label={count ? (count === 1 ? 'Save 1 measurement' : `Save ${count} measurements`) : saved ? 'Measurements saved' : 'Set a measurement'}
            tone={count ? 'commit' : 'skip'}
            disabled={!count}
            onPress={save}
          />
        </>
      }
      below={entries.length ? <RecentLog tone="tape" entries={entries} /> : undefined}
    >
      <ReadingTiles
        label="Measurement to set"
        active={active}
        onSelect={setActive}
        readings={SPOTS.map((item) => {
          const value = shown(item.key);
          return { key: item.key, label: item.label, value: value === null ? null : String(value), unit, hint: hint(item.key) };
        })}
      />
      <NumberDial
        card={{ title: spot.label, unitSwitch }}
        key={`${spot.key}-${unit}`}
        label={`${spot.label} in ${imperial ? 'inches' : 'centimeters'}`}
        value={shown(spot.key)}
        onChange={(next) => {
          setError(null);
          setDraft((current) => ({ ...current, [spot.key]: lengthToCm(next, unit) }));
        }}
        min={imperial ? 12 : 30}
        max={imperial ? 100 : 250}
        step={0.1}
        placeholder={lastOf(spot.key) ?? toDisplay(spot.startCm)}
        unit={unit}
        spacing={6}
        tickEvery={0.5}
        majorEvery={1}
        labelEvery={1}
        clearInline
        onClear={() => setDraft((current) => ({ ...current, [spot.key]: null }))}
      />
    </Stage>
  );
}

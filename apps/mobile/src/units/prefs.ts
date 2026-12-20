import {
  IMPERIAL_PREFS,
  METRIC_PREFS,
  displayDistance,
  displayElevation,
  displayGlucose,
  displayLength,
  displayMass,
  displaySpeed,
  displayVolume,
  displayWeight,
  glucoseToMgDl,
  glucoseUnitLabel,
  legacyUnitSystem,
  lengthToCm,
  massToGrams,
  paceSecForUnit,
  prefsFromLegacy,
  roundTo,
  splitMeters,
  toKg,
  type DistanceUnit,
  type GlucoseUnit,
  type LengthUnit,
  type MassUnit,
  type UnitPrefs,
  type VolumeUnit,
  type WeightUnit,
} from '@flex/fitness-engine';
import type { Profile } from '../data/db';

export type { DistanceUnit, GlucoseUnit, LengthUnit, MassUnit, UnitPrefs, VolumeUnit, WeightUnit };

export const UNIT_ROWS: {
  key: keyof UnitPrefs;
  label: string;
  options: { value: string; label: string }[];
}[] = [
  { key: 'weightUnit', label: 'Weight', options: [{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }] },
  { key: 'lengthUnit', label: 'Length', options: [{ value: 'cm', label: 'cm' }, { value: 'in', label: 'in' }] },
  { key: 'distanceUnit', label: 'Distance', options: [{ value: 'km', label: 'km' }, { value: 'mi', label: 'mi' }] },
  { key: 'volumeUnit', label: 'Water', options: [{ value: 'ml', label: 'ml' }, { value: 'floz', label: 'fl oz' }] },
  { key: 'massUnit', label: 'Food', options: [{ value: 'g', label: 'g' }, { value: 'oz', label: 'oz' }] },
  {
    key: 'glucoseUnit',
    label: 'Glucose',
    options: [{ value: 'mgdl', label: 'mg/dL' }, { value: 'mmol', label: 'mmol/L' }],
  },
];

function pick<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

export function unitsOf(profile: Partial<Profile> | null | undefined): UnitPrefs {
  const fallback = prefsFromLegacy(profile?.unitSystem);
  return {
    weightUnit: pick(profile?.weightUnit, ['kg', 'lb'], fallback.weightUnit),
    lengthUnit: pick(profile?.lengthUnit, ['cm', 'in'], fallback.lengthUnit),
    distanceUnit: pick(profile?.distanceUnit, ['km', 'mi'], fallback.distanceUnit),
    volumeUnit: pick(profile?.volumeUnit, ['ml', 'floz'], fallback.volumeUnit),
    massUnit: pick(profile?.massUnit, ['g', 'oz'], fallback.massUnit),
    glucoseUnit: pick(profile?.glucoseUnit, ['mgdl', 'mmol'], fallback.glucoseUnit),
  };
}

export function withUnitPrefs(profile: Profile, prefs: UnitPrefs): Profile {
  return { ...profile, ...prefs, unitSystem: legacyUnitSystem(prefs) };
}

export function applyPreset(kind: 'metric' | 'imperial'): UnitPrefs {
  return kind === 'imperial' ? { ...IMPERIAL_PREFS } : { ...METRIC_PREFS };
}

/** The preset these units add up to, or null for a mix. Glucose is left out: both presets share it. */
export function presetOf(prefs: UnitPrefs): 'metric' | 'imperial' | null {
  const matches = (preset: UnitPrefs) =>
    UNIT_ROWS.every(({ key }) => key === 'glucoseUnit' || prefs[key] === preset[key]);
  if (matches(METRIC_PREFS)) return 'metric';
  if (matches(IMPERIAL_PREFS)) return 'imperial';
  return null;
}

export function weightLabel(unit: WeightUnit): string {
  return unit;
}

export function lengthLabel(unit: LengthUnit): string {
  return unit;
}

export function distanceLabel(unit: DistanceUnit): string {
  return unit;
}

export function massLabel(unit: MassUnit): string {
  return unit;
}

export function formatWeight(kg: number, unit: WeightUnit): string {
  return `${displayWeight(kg, unit)} ${unit}`;
}

export function formatHeight(cm: number, unit: LengthUnit): string {
  if (unit === 'cm') return `${Math.round(cm)} cm`;
  const total = Math.round(cm / 2.54);
  return `${Math.floor(total / 12)}′${total % 12}″`;
}

export function formatTape(cm: number, unit: LengthUnit): string {
  return `${displayLength(cm, unit)} ${unit}`;
}

export function formatRunDistance(meters: number, unit: DistanceUnit, digits = 2): string {
  return `${displayDistance(meters, unit, digits)} ${unit}`;
}

export function formatPaceUnit(unit: DistanceUnit): string {
  return `/${unit}`;
}

export function formatPaceDisplay(secPerKm: number | null, unit: DistanceUnit): string {
  if (secPerKm == null || !Number.isFinite(secPerKm) || secPerKm <= 0 || secPerKm > 3600) return '—';
  const whole = Math.round(paceSecForUnit(secPerKm, unit));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

export function formatSpeedLabel(kmh: number, unit: DistanceUnit): string {
  return `${displaySpeed(kmh, unit).toFixed(1)} ${unit === 'mi' ? 'mph' : 'km/h'}`;
}

export function formatElevation(meters: number, unit: LengthUnit): string {
  return `+${displayElevation(meters, unit)} ${unit === 'in' ? 'ft' : 'm'}`;
}

export function formatWater(ml: number, unit: VolumeUnit): string {
  const shown = displayVolume(ml, unit);
  return `${shown.value} ${shown.unit}`;
}

export function formatFoodMass(grams: number, unit: MassUnit): string {
  return `${displayMass(grams, unit)} ${unit}`;
}

export function formatGlucoseLabel(mgDl: number, unit: GlucoseUnit): string {
  return `${displayGlucose(mgDl, unit)} ${glucoseUnitLabel(unit)}`;
}

export function workoutSystem(unit: WeightUnit): 'metric' | 'imperial' {
  return unit === 'lb' ? 'imperial' : 'metric';
}

export {
  displayDistance,
  displayGlucose,
  displayLength,
  displayMass,
  displaySpeed,
  displayVolume,
  displayWeight,
  glucoseToMgDl,
  glucoseUnitLabel,
  lengthToCm,
  massToGrams,
  roundTo,
  splitMeters,
  toKg,
};

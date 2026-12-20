export type UnitSystem = 'metric' | 'imperial';
export type WeightUnit = 'kg' | 'lb';
export type LengthUnit = 'cm' | 'in';
export type DistanceUnit = 'km' | 'mi';
export type VolumeUnit = 'ml' | 'floz';
export type MassUnit = 'g' | 'oz';
export type GlucoseUnit = 'mgdl' | 'mmol';

export type UnitPrefs = {
  weightUnit: WeightUnit;
  lengthUnit: LengthUnit;
  distanceUnit: DistanceUnit;
  volumeUnit: VolumeUnit;
  massUnit: MassUnit;
  glucoseUnit: GlucoseUnit;
};

export const METRIC_PREFS: UnitPrefs = {
  weightUnit: 'kg',
  lengthUnit: 'cm',
  distanceUnit: 'km',
  volumeUnit: 'ml',
  massUnit: 'g',
  glucoseUnit: 'mgdl',
};

export const IMPERIAL_PREFS: UnitPrefs = {
  weightUnit: 'lb',
  lengthUnit: 'in',
  distanceUnit: 'mi',
  volumeUnit: 'floz',
  massUnit: 'oz',
  glucoseUnit: 'mgdl',
};

const CM_PER_INCH = 2.54;
const METERS_PER_MILE = 1609.344;
const ML_PER_FLOZ = 29.5735295625;
const GRAMS_PER_OZ = 28.349523125;
const MGDL_PER_MMOL = 18.0182;

export function prefsFromLegacy(unitSystem: UnitSystem | null | undefined): UnitPrefs {
  return unitSystem === 'imperial' ? { ...IMPERIAL_PREFS } : { ...METRIC_PREFS };
}

/** Legacy bundled flag: imperial when any body/run unit is imperial. */
export function legacyUnitSystem(prefs: Pick<UnitPrefs, 'weightUnit' | 'lengthUnit' | 'distanceUnit'>): UnitSystem {
  return prefs.weightUnit === 'lb' || prefs.lengthUnit === 'in' || prefs.distanceUnit === 'mi' ? 'imperial' : 'metric';
}

export function weightSystem(unit: UnitSystem | WeightUnit): UnitSystem {
  return unit === 'imperial' || unit === 'lb' ? 'imperial' : 'metric';
}

export function kgToLb(kg: number): number {
  if (!Number.isFinite(kg)) throw new Error('Weight must be a finite number.');
  return kg * 2.2046226218;
}

export function lbToKg(lb: number): number {
  if (!Number.isFinite(lb)) throw new Error('Weight must be a finite number.');
  return lb / 2.2046226218;
}

export function roundTo(value: number, places: number): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

export function displayWeight(kg: number, unit: UnitSystem | WeightUnit): number {
  return weightSystem(unit) === 'imperial' ? roundTo(kgToLb(kg), 1) : roundTo(kg, 1);
}

export function toKg(value: number, unit: UnitSystem | WeightUnit): number {
  if (!Number.isFinite(value) || value <= 0) throw new Error('Weight must be greater than zero.');
  return weightSystem(unit) === 'imperial' ? lbToKg(value) : value;
}

export function cmToInches(cm: number): number {
  return cm / CM_PER_INCH;
}

export function inchesToCm(inches: number): number {
  return inches * CM_PER_INCH;
}

export function displayLength(cm: number, unit: LengthUnit, places = 1): number {
  return roundTo(unit === 'in' ? cmToInches(cm) : cm, places);
}

export function lengthToCm(value: number, unit: LengthUnit): number {
  return unit === 'in' ? roundTo(inchesToCm(value), 2) : value;
}

export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  const totalInches = cm / CM_PER_INCH;
  const feet = Math.floor(totalInches / 12);
  const inches = roundTo(totalInches - feet * 12, 0);
  return { feet, inches };
}

export function feetInchesToCm(feet: number, inches: number): number {
  return roundTo((feet * 12 + inches) * CM_PER_INCH, 1);
}

export function metersToMiles(meters: number): number {
  return meters / METERS_PER_MILE;
}

export function milesToMeters(miles: number): number {
  return miles * METERS_PER_MILE;
}

export function displayDistance(meters: number, unit: DistanceUnit, digits = 2): string {
  const value = unit === 'mi' ? metersToMiles(meters) : meters / 1000;
  return value.toFixed(digits);
}

export function distanceToMeters(value: number, unit: DistanceUnit): number {
  return unit === 'mi' ? milesToMeters(value) : value * 1000;
}

export function splitMeters(unit: DistanceUnit): number {
  return unit === 'mi' ? METERS_PER_MILE : 1000;
}

/** Pace is stored as seconds per kilometre. */
export function paceSecForUnit(secPerKm: number, unit: DistanceUnit): number {
  return unit === 'mi' ? secPerKm * (METERS_PER_MILE / 1000) : secPerKm;
}

export function kmhToMph(kmh: number): number {
  return kmh / (METERS_PER_MILE / 1000);
}

export function mphToKmh(mph: number): number {
  return mph * (METERS_PER_MILE / 1000);
}

export function displaySpeed(kmh: number, unit: DistanceUnit): number {
  return roundTo(unit === 'mi' ? kmhToMph(kmh) : kmh, 1);
}

export function speedToKmh(value: number, unit: DistanceUnit): number {
  return unit === 'mi' ? mphToKmh(value) : value;
}

export function metersToFeet(meters: number): number {
  return meters * 3.280839895;
}

export function displayElevation(meters: number, unit: LengthUnit): number {
  return Math.round(unit === 'in' ? metersToFeet(meters) : meters);
}

export function mlToFlOz(ml: number): number {
  return ml / ML_PER_FLOZ;
}

export function flOzToMl(oz: number): number {
  return oz * ML_PER_FLOZ;
}

export function displayVolume(ml: number, unit: VolumeUnit): { value: string; unit: string } {
  if (unit === 'floz') return { value: String(Math.round(mlToFlOz(ml))), unit: 'fl oz' };
  if (ml >= 1000) return { value: (ml / 1000).toFixed(ml % 1000 === 0 ? 1 : 2), unit: 'L' };
  return { value: String(Math.round(ml)), unit: 'ml' };
}

export function gramsToOz(grams: number): number {
  return grams / GRAMS_PER_OZ;
}

export function ozToGrams(oz: number): number {
  return oz * GRAMS_PER_OZ;
}

export function displayMass(grams: number, unit: MassUnit, places = 1): number {
  return unit === 'oz' ? roundTo(gramsToOz(grams), places) : roundTo(grams, places === 1 ? 0 : places);
}

export function massToGrams(value: number, unit: MassUnit): number {
  return unit === 'oz' ? roundTo(ozToGrams(value), 1) : value;
}

export function mgDlToMmol(mgDl: number): number {
  return mgDl / MGDL_PER_MMOL;
}

export function mmolToMgDl(mmol: number): number {
  return mmol * MGDL_PER_MMOL;
}

export function displayGlucose(mgDl: number, unit: GlucoseUnit): number {
  return unit === 'mmol' ? roundTo(mgDlToMmol(mgDl), 1) : Math.round(mgDl);
}

export function glucoseToMgDl(value: number, unit: GlucoseUnit): number {
  return unit === 'mmol' ? Math.round(mmolToMgDl(value)) : Math.round(value);
}

export function glucoseUnitLabel(unit: GlucoseUnit): string {
  return unit === 'mmol' ? 'mmol/L' : 'mg/dL';
}

/** Calendar date in a timezone. Uses en-CA so the result is YYYY-MM-DD. */
export function localDateISO(instant: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  const day = parts.find((part) => part.type === 'day')?.value;
  if (!year || !month || !day) throw new Error('Could not format the local date.');
  return `${year}-${month}-${day}`;
}

const DAY_MS = 86_400_000;

function utcMs(date: string): number {
  return Date.parse(`${date}T00:00:00Z`);
}

/** Calendar maths works on YYYY-MM-DD strings, so a clock change can never shift a day. */
export function addDays(date: string, days: number): string {
  return new Date(utcMs(date) + days * DAY_MS).toISOString().slice(0, 10);
}

/** The first day of the month that is `months` away. */
export function addMonths(date: string, months: number): string {
  const first = new Date(utcMs(`${date.slice(0, 7)}-01`));
  first.setUTCMonth(first.getUTCMonth() + months);
  return first.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((utcMs(to) - utcMs(from)) / DAY_MS);
}

/** Monday is 0 and Sunday is 6, the same numbering as a plan's `weekday`. */
export function weekdayOf(date: string): number {
  return (new Date(utcMs(date)).getUTCDay() + 6) % 7;
}

/** The Monday-to-Sunday week that holds this date. */
export function weekOf(date: string): string[] {
  const monday = addDays(date, -weekdayOf(date));
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

/** Every full week that touches this date's month. */
export function monthWeeks(date: string): string[][] {
  const month = date.slice(0, 7);
  const weeks: string[][] = [];
  for (let week = weekOf(`${month}-01`); week[0]!.slice(0, 7) <= month; week = weekOf(addDays(week[0]!, 7))) weeks.push(week);
  return weeks;
}

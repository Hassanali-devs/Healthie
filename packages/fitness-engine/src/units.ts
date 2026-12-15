export type UnitSystem = 'metric' | 'imperial';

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

export function displayWeight(kg: number, unit: UnitSystem): number {
  return unit === 'imperial' ? roundTo(kgToLb(kg), 1) : roundTo(kg, 1);
}

export function toKg(value: number, unit: UnitSystem): number {
  if (!Number.isFinite(value) || value <= 0) throw new Error('Weight must be greater than zero.');
  return unit === 'imperial' ? lbToKg(value) : value;
}

export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  const totalInches = cm / 2.54;
  const feet = Math.floor(totalInches / 12);
  const inches = roundTo(totalInches - feet * 12, 0);
  return { feet, inches };
}

export function feetInchesToCm(feet: number, inches: number): number {
  return roundTo((feet * 12 + inches) * 2.54, 1);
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

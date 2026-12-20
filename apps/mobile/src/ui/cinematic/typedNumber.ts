/** How a typed numeral should be read back into the dial's stored unit. */
export type TypedKind = 'number' | 'clock' | 'feetInches';

export function decimalsForStep(step: number): number {
  if (!(step < 1)) return 0;
  return Math.min(3, (String(step).split('.')[1] ?? '').length);
}

/** Accept 92.2, 92,2, and 2,000 — the shapes people actually type. */
export function parseTypedNumber(text: string): number | null {
  const trimmed = text.trim().replace(/\s/g, '');
  if (!trimmed) return null;
  const stripped = trimmed.replace(/[^\d.,-]/g, '');
  if (!stripped || stripped === '-' || stripped === '.' || stripped === ',') return null;

  let normalized = stripped;
  const lastComma = stripped.lastIndexOf(',');
  const lastDot = stripped.lastIndexOf('.');
  if (lastComma >= 0 && lastDot >= 0) {
    normalized = lastComma > lastDot ? stripped.replace(/\./g, '').replace(',', '.') : stripped.replace(/,/g, '');
  } else if (lastComma >= 0) {
    const fraction = stripped.length - lastComma - 1;
    const commas = stripped.split(',').length - 1;
    normalized = commas === 1 && fraction > 0 && fraction !== 3 ? stripped.replace(',', '.') : stripped.replace(/,/g, '');
  }

  if (!/^-?\d+(\.\d+)?$/.test(normalized) && !/^-?\.\d+$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

/** Quiet hours: 22:00, 7:30, 2200, 730, or just 22. */
export function parseTypedClock(text: string): number | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const colon = /^(\d{1,2}):(\d{1,2})$/.exec(trimmed);
  if (colon) {
    const hours = Number(colon[1]);
    const minutes = Number(colon[2]);
    if (hours > 23 || minutes > 59) return null;
    return hours * 60 + minutes;
  }
  const digits = trimmed.replace(/\D/g, '');
  if (/^\d{1,2}$/.test(digits)) {
    const hours = Number(digits);
    return hours <= 23 ? hours * 60 : null;
  }
  if (/^\d{3,4}$/.test(digits)) {
    const padded = digits.padStart(4, '0');
    const hours = Number(padded.slice(0, 2));
    const minutes = Number(padded.slice(2));
    if (hours > 23 || minutes > 59) return null;
    return hours * 60 + minutes;
  }
  return null;
}

/**
 * Height in inches. 70 stays inches; 5′10″, 5'10, and 5 10 are feet and inches.
 * A lone 4–7 is read as feet, because adult height never lands on 4–7 inches.
 */
export function parseTypedFeetInches(text: string): number | null {
  const trimmed = text
    .trim()
    .replace(/[′']/g, "'")
    .replace(/[″"]/g, '')
    .replace(/ft/gi, "'")
    .replace(/in/gi, '')
    .trim();
  if (!trimmed) return null;

  const pair = /^(\d+)\s*'\s*(\d+(?:[.,]\d+)?)?$/.exec(trimmed) ?? /^(\d+)\s+(\d+(?:[.,]\d+)?)$/.exec(trimmed);
  if (pair) {
    const feet = Number(pair[1]);
    const inches = pair[2] ? parseTypedNumber(pair[2]) : 0;
    if (inches == null || inches >= 12 || feet < 0) return null;
    return feet * 12 + inches;
  }

  const value = parseTypedNumber(trimmed.replace(/'/g, ''));
  if (value == null || value < 0) return null;
  if (Number.isInteger(value) && value >= 4 && value <= 7) return value * 12;
  return value;
}

export function parseTyped(text: string, kind: TypedKind = 'number'): number | null {
  if (kind === 'clock') return parseTypedClock(text);
  if (kind === 'feetInches') return parseTypedFeetInches(text);
  return parseTypedNumber(text);
}

export function snapTyped(value: number, min: number, max: number, step: number): number {
  const decimals = decimalsForStep(step);
  const clamped = Math.min(max, Math.max(min, value));
  const index = Math.round((clamped - min) / step);
  const count = Math.round((max - min) / step);
  const bounded = Math.min(count, Math.max(0, index));
  return Number((min + bounded * step).toFixed(decimals));
}

export function seedTyped(value: number, kind: TypedKind, decimals: number, format?: (value: number) => string): string {
  if (kind === 'clock' || kind === 'feetInches') return format ? format(value) : String(value);
  return value.toFixed(decimals);
}

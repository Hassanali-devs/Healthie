import { displayDistance, displaySpeed, paceSecForUnit, splitMeters, type DistanceUnit, type LengthUnit } from '@flex/fitness-engine';
import type { RunLap, RunPoint } from './types';

const EARTH_M = 6_371_000;

export function haversineM(a: Pick<RunPoint, 'lat' | 'lng'>, b: Pick<RunPoint, 'lat' | 'lng'>): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Fixes worse than this are too loose to measure a stride with. */
export const MAX_FIX_ACCURACY_M = 35;
/** Faster than a sprinter; anything above is a GPS jump, not movement. */
const MAX_RUN_SPEED_MPS = 12;

export function usableFix(point: Pick<RunPoint, 'accuracy'>): boolean {
  return point.accuracy == null || point.accuracy <= MAX_FIX_ACCURACY_M;
}

export function pathDistanceM(points: RunPoint[]): number {
  let total = 0;
  let prev: RunPoint | null = null;
  for (const next of points) {
    if (!usableFix(next)) continue;
    if (prev) {
      const step = haversineM(prev, next);
      const seconds = (Date.parse(next.recordedAt) - Date.parse(prev.recordedAt)) / 1000;
      // Judge a step by the speed it implies, so a long gap after a dropout still counts.
      const limit = Number.isFinite(seconds) && seconds > 0 ? Math.max(40, seconds * MAX_RUN_SPEED_MPS) : 40;
      if (step < limit) total += step;
    }
    prev = next;
  }
  return total;
}

/**
 * Apple Health (iPhone motion + Apple Watch) is the cross-check for GPS. GPS wins while it keeps up;
 * Health takes over once it is clearly ahead, which is what a lost or sleeping GPS looks like.
 */
export function fuseDistanceM(gpsM: number, healthM: number | null): { distanceM: number; source: 'gps' | 'health' } {
  if (healthM != null && healthM > gpsM * 1.15 + 25) return { distanceM: healthM, source: 'health' };
  return { distanceM: gpsM, source: 'gps' };
}

export function elevationGainM(points: RunPoint[]): number {
  let gain = 0;
  let last: number | null = null;
  for (const point of points) {
    if (point.altitude == null) continue;
    if (last != null) {
      const delta = point.altitude - last;
      if (delta > 0.6) gain += delta;
    }
    last = point.altitude;
  }
  return gain;
}

/** Running ≈ 1.036 kcal per kg per km; brisk walking ≈ 0.7 (ACSM walking equation at 5-6 km/h). */
export function estimateCalories(distanceM: number, weightKg: number | null, walking = false): number {
  const kg = weightKg && weightKg > 30 ? weightKg : 70;
  return Math.max(0, (distanceM / 1000) * kg * (walking ? 0.7 : 1.036));
}

export function estimateSteps(distanceM: number): number {
  return Math.round((distanceM / 1000) * 1300);
}

export function paceSecPerKm(distanceM: number, durationMs: number): number | null {
  if (distanceM < 5 || durationMs < 1000) return null;
  return (durationMs / 1000) / (distanceM / 1000);
}

/** Recent-window pace from measured points; falls back to GPS speed. Never fabricates. */
export function currentPaceSecPerKm(points: RunPoint[], windowSec = 45): number | null {
  if (points.length < 2) {
    const speed = points[points.length - 1]?.speed;
    if (speed != null && speed > 0.4) return 1000 / speed;
    return null;
  }
  const last = points[points.length - 1]!;
  const endMs = Date.parse(last.recordedAt);
  if (!Number.isFinite(endMs)) return null;
  let startIdx = 0;
  for (let i = points.length - 2; i >= 0; i -= 1) {
    const t = Date.parse(points[i]!.recordedAt);
    if (!Number.isFinite(t)) continue;
    if (endMs - t >= windowSec * 1000) {
      startIdx = i;
      break;
    }
    startIdx = i;
  }
  const slice = points.slice(startIdx);
  const dist = pathDistanceM(slice);
  const ms = Date.parse(slice[slice.length - 1]!.recordedAt) - Date.parse(slice[0]!.recordedAt);
  const fromWindow = paceSecPerKm(dist, ms);
  if (fromWindow != null) return fromWindow;
  if (last.speed != null && last.speed > 0.4) return 1000 / last.speed;
  return null;
}

export function estimateCadenceSpm(steps: number, durationMs: number): number | null {
  if (steps < 20 || durationMs < 15_000) return null;
  return Math.round((steps / (durationMs / 1000)) * 60);
}

export function formatPace(secPerKm: number | null): string {
  if (secPerKm == null || !Number.isFinite(secPerKm) || secPerKm <= 0 || secPerKm > 3600) return '—';
  const whole = Math.round(secPerKm);
  const minutes = Math.floor(whole / 60);
  const seconds = whole % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatClockHms(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatKm(meters: number, digits = 2): string {
  return (meters / 1000).toFixed(digits);
}

export function formatDistance(meters: number, unit: DistanceUnit, digits = 2): string {
  return displayDistance(meters, unit, digits);
}

export function formatPaceFor(secPerKm: number | null, unit: DistanceUnit): string {
  if (secPerKm == null) return formatPace(null);
  return formatPace(paceSecForUnit(secPerKm, unit));
}

export function formatSpeed(kmh: number, unit: DistanceUnit): string {
  return displaySpeed(kmh, unit).toFixed(1);
}

export function speedUnit(unit: DistanceUnit): string {
  return unit === 'mi' ? 'mph' : 'km/h';
}

export function paceUnit(unit: DistanceUnit): string {
  return `/${unit}`;
}

export function formatElevationGain(meters: number, length: LengthUnit): string {
  if (meters <= 0) return '—';
  return length === 'in' ? `+${Math.round(meters * 3.28084)} ft` : `+${Math.round(meters)} m`;
}

/** Gaps between fixes longer than this were pauses or stops, not running time. */
const LAP_GAP_MS = 15_000;

/**
 * Splits from the route itself: each split's own time, from point timestamps, with pauses left out.
 * Used when a run has no split times from the live clock (older runs, restored runs).
 */
export function buildAutoLaps(points: RunPoint[], durationMs: number, splitM = 1000): RunLap[] {
  if (points.length < 2 || durationMs <= 0) return [];
  const laps: RunLap[] = [];
  let cumulative = 0;
  let activeMs = 0;
  let lapStartDist = 0;
  let lapStartMs = 0;
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1]!;
    const point = points[i]!;
    const step = haversineM(prev, point);
    const gap = Date.parse(point.recordedAt) - Date.parse(prev.recordedAt);
    const stepMs = Number.isFinite(gap) && gap > 0 && gap <= LAP_GAP_MS ? gap : 0;
    while (step > 0 && cumulative + step - lapStartDist >= splitM) {
      const need = lapStartDist + splitM - cumulative;
      const crossMs = activeMs + stepMs * (need / step);
      const lapMs = Math.max(0, Math.round(crossMs - lapStartMs));
      laps.push({ index: laps.length + 1, distanceM: splitM, durationMs: lapMs, paceSecPerKm: lapMs > 0 ? lapMs / splitM : null, recordedAt: point.recordedAt });
      lapStartDist += splitM;
      lapStartMs = crossMs;
    }
    cumulative += step;
    activeMs += stepMs;
  }
  return laps;
}

/** Splits from the elapsed run time (pause-free) at which each one was completed. */
export function lapsFromSplitTimes(splitTimesMs: readonly number[], splitM = 1000, finishedAt = new Date().toISOString()): RunLap[] {
  return splitTimesMs.map((at, index) => {
    const lapMs = Math.max(0, at - (index ? splitTimesMs[index - 1]! : 0));
    return { index: index + 1, distanceM: splitM, durationMs: lapMs, paceSecPerKm: lapMs > 0 ? lapMs / splitM : null, recordedAt: finishedAt };
  });
}

export function goalLabel(kind: 'open' | 'distance' | 'time', value: number | null, unit: DistanceUnit = 'km'): string {
  if (kind === 'open' || value == null) return 'Open run';
  if (kind === 'distance') {
    const shown = unit === 'mi' ? Number((value / 1.609344).toFixed(2)) : value;
    return `${shown} ${unit}`;
  }
  return `${Math.round(value)} min`;
}

export { splitMeters };

/** Free runs only: distance says nothing about effort, so the title never claims a run type. */
export function runTitleFrom(distanceM: number, localDate: string): string {
  const km = distanceM / 1000;
  if (km >= 10) return 'Long run';
  if (km > 0.2) return 'Outdoor run';
  return `Run · ${localDate}`;
}

export function indoorTitleFrom(distanceM: number): string {
  const km = distanceM / 1000;
  if (km >= 10) return 'Indoor long run';
  return 'Indoor run';
}

/**
 * ACSM metabolic equations (running ≥ 8 km/h, walking below). VO2 in ml/kg/min → kcal/min at
 * ~5 kcal per litre O2. Labelled "estimated" wherever it's shown.
 */
export function treadmillKcalPerMin(speedKmh: number, inclinePct: number, weightKg: number | null): number {
  if (speedKmh <= 0) return 0;
  const kg = weightKg && weightKg > 30 ? weightKg : 70;
  const mPerMin = (speedKmh * 1000) / 60;
  const grade = Math.max(0, inclinePct) / 100;
  const vo2 = speedKmh >= 8 ? 3.5 + 0.2 * mPerMin + 0.9 * mPerMin * grade : 3.5 + 0.1 * mPerMin + 1.8 * mPerMin * grade;
  return (vo2 * kg) / 1000 * 5;
}

/** Height-based stride until the user calibrates against a treadmill display. */
export function defaultStrideM(heightCm: number | null, running: boolean): number {
  const h = heightCm && heightCm > 120 && heightCm < 230 ? heightCm / 100 : 1.75;
  return Math.round(h * (running ? 0.65 : 0.415) * 100) / 100;
}

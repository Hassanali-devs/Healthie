import { daysBetween, localDateISO } from '@flex/fitness-engine';

export function timeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

export function todayISO(now = new Date()): string {
  return localDateISO(now, timeZone());
}

export function currentWeek(now = new Date()): { from: string; to: string; today: string } {
  const today = todayISO(now);
  const [year, month, day] = today.split('-').map(Number);
  const utc = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1));
  const weekday = utc.getUTCDay();
  const mondayOffset = weekday === 0 ? -6 : 1 - weekday;
  const start = new Date(utc);
  start.setUTCDate(start.getUTCDate() + mondayOffset);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 6);
  const iso = (date: Date) => date.toISOString().slice(0, 10);
  return { from: iso(start), to: iso(end), today };
}

function formatDate(iso: string, options: Intl.DateTimeFormatOptions): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' });
}

export function formatLongDate(iso: string): string {
  return formatDate(iso, { weekday: 'long', day: 'numeric', month: 'long' });
}

export function formatMonth(iso: string): string {
  return formatDate(iso, { month: 'long', year: 'numeric' });
}

export function formatDayMonth(iso: string): string {
  return formatDate(iso, { day: 'numeric', month: 'long' });
}

/** "Tue 22", for buttons that name a nearby day. */
export function formatShortDay(iso: string): string {
  return formatDate(iso, { weekday: 'short', day: 'numeric' });
}

/** Today, Tomorrow or Yesterday when it is one of those, otherwise the weekday. */
export function relativeDay(iso: string, today: string): string {
  const names: Record<number, string> = { [-1]: 'Yesterday', 0: 'Today', 1: 'Tomorrow' };
  return names[daysBetween(today, iso)] ?? formatDate(iso, { weekday: 'long' });
}

/** Now, on that day. Entries for an earlier day stay behind newer ones in lists that show the latest. */
export function stampOn(localDate: string, now = new Date()): string {
  return new Date(now.getTime() - daysBetween(localDate, todayISO(now)) * 86_400_000).toISOString();
}

export function formatSleepHours(hours: number): string {
  const total = Math.round(hours * 60);
  const minutes = total % 60;
  return `${Math.floor(total / 60)}h${minutes ? ` ${minutes}m` : ''}`;
}

/** "Today", or a compact "19 Dec". */
export function formatShortDate(iso: string): string {
  if (iso === todayISO()) return 'Today';
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1));
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

export function weekdayIndex(iso = todayISO()): number {
  const [year, month, day] = iso.split('-').map(Number);
  const utc = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1));
  const jsDay = utc.getUTCDay();
  return jsDay === 0 ? 6 : jsDay - 1;
}

export function greeting(now = new Date()): string {
  const hour = now.getHours();
  if (hour < 12) return 'Good morning.';
  if (hour < 17) return 'Good afternoon.';
  return 'Good evening.';
}

export function formatClock(totalSeconds: number): string {
  const seconds = Math.max(0, totalSeconds);
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

function dayMonth(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

/** "2026-12-14_2026-12-20" → "14 Dec – 20 Dec", on its own or inside a sentence. */
export function readableWeekKeys(text: string): string {
  return text.replace(/(\d{4}-\d{2}-\d{2})_(\d{4}-\d{2}-\d{2})/g, (_, from: string, to: string) => `${dayMonth(from)} – ${dayMonth(to)}`);
}

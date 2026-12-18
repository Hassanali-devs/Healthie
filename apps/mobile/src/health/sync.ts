import type { AccessState } from '@flex/contracts';
import type { Db } from '@/src/data/db';
import {
  getHealthPrefs,
  getHealthStatus,
  getProviderCursor,
  setDailyAggregate,
  setHealthStatus,
  setProviderCursor,
  setProviderScope,
  upsertImportedAggregateSample,
} from '@/src/data/db';
import { todayISO } from '@/src/data/dates';
import { daysAgoLocal } from './dates';
import { humanizeHealthError } from './errors';
import { defaultProvider, getHealthAdapter, SYNC_METRICS } from './provider';
import type { SyncMetric } from './types';

/** Max lookback on first connect / forced reconnect — keeps HealthKit queries bounded. */
const MAX_LOOKBACK_DAYS = 30;
/** Rolling window re-fetched on every sync so late Watch / sleep / RHR backfills land. */
const DEFAULT_LOOKBACK_DAYS = 14;
/** Avoid hammering HealthKit when AppState flips active repeatedly. */
const FOREGROUND_THROTTLE_MS = 60_000;

let lastForegroundSyncAt = 0;

export type SyncResult = {
  provider: string;
  state: AccessState;
  detail: string;
  aggregateCount: number;
};

function wantedMetrics(prefs: Record<string, boolean>): SyncMetric[] {
  const selected = SYNC_METRICS.filter((metric) => prefs[metric]);
  return selected.length ? selected : [...SYNC_METRICS];
}

/**
 * True once the user has gone through Connect (or a prior link attempt).
 * Includes `error` so a failed sync can retry on focus / foreground without
 * forcing the user through Connect again.
 */
export async function hasRequestedHealthAccess(db: Db, userId: string): Promise<boolean> {
  const adapter = getHealthAdapter();
  const provider = adapter?.id ?? defaultProvider();
  const rows = await getHealthStatus(db, userId);
  const row = rows.find((item) => item.provider === provider);
  if (!row) return false;
  return (
    row.state === 'requested' ||
    row.state === 'available' ||
    row.state === 'noData' ||
    row.state === 'error'
  );
}

/** Request OS permissions for preferred (or default) metrics, then sync. */
export async function connectAndSync(db: Db, userId: string): Promise<SyncResult> {
  const adapter = getHealthAdapter();
  if (!adapter) {
    const detail = 'No native health adapter on this platform.';
    await setHealthStatus(db, userId, defaultProvider(), 'unsupported', detail);
    return { provider: defaultProvider(), state: 'unsupported', detail, aggregateCount: 0 };
  }

  const available = await adapter.isAvailable();
  if (!available) {
    const detail =
      adapter.id === 'healthkit'
        ? 'HealthKit is not available on this device.'
        : 'Health Connect is not installed or needs an update.';
    await setHealthStatus(db, userId, adapter.id, 'error', detail);
    return { provider: adapter.id, state: 'error', detail, aggregateCount: 0 };
  }

  const prefs = await getHealthPrefs(db, userId);
  const metrics = wantedMetrics(prefs);
  const auth = await adapter.requestPermissions(metrics);
  if (!auth.ok) {
    const mapped = humanizeHealthError(new Error(auth.detail));
    await setHealthStatus(db, userId, adapter.id, mapped.state, mapped.detail);
    return { provider: adapter.id, state: mapped.state, detail: mapped.detail, aggregateCount: 0 };
  }

  // Mark requested before sync so Progress auto-refresh is allowed afterward.
  await setHealthStatus(db, userId, adapter.id, 'requested', auth.detail);
  return runHealthSync(db, userId, { force: true });
}

/**
 * Foreground / manual sync — always re-reads a rolling ~7-day window for every
 * preferred metric. First connect (or `force`) pulls up to 30 days.
 * Skips native queries until Connect has been used (unless `force`).
 */
export async function runHealthSync(
  db: Db,
  userId: string,
  options?: { force?: boolean },
): Promise<SyncResult> {
  const adapter = getHealthAdapter();
  if (!adapter) {
    const detail = 'No native health adapter on this platform.';
    await setHealthStatus(db, userId, defaultProvider(), 'unsupported', detail);
    return { provider: defaultProvider(), state: 'unsupported', detail, aggregateCount: 0 };
  }

  if (!options?.force && !(await hasRequestedHealthAccess(db, userId))) {
    const detail = 'Not connected yet. Open Apple Health / Health Connect and tap Connect.';
    // Don't overwrite a clearer existing status with noise.
    const existing = (await getHealthStatus(db, userId)).find((row) => row.provider === adapter.id);
    if (!existing || existing.state === 'error' || existing.state === 'notRequested') {
      await setHealthStatus(db, userId, adapter.id, 'notRequested', detail);
    }
    return { provider: adapter.id, state: 'notRequested', detail, aggregateCount: 0 };
  }

  const prefs = await getHealthPrefs(db, userId);
  const metrics = wantedMetrics(prefs);
  const to = todayISO();
  const maxFrom = daysAgoLocal(MAX_LOOKBACK_DAYS);
  const rollingFrom = daysAgoLocal(DEFAULT_LOOKBACK_DAYS);
  // Cursor marks "we have completed at least one sync" — it must NOT shrink the
  // lookback to "today only" or late-arriving sleep/steps for past days never land.
  const priorSync = await getProviderCursor(db, userId, adapter.id, 'health_sync');
  const stepsLegacy = await getProviderCursor(db, userId, adapter.id, 'steps');
  const hasPriorSync = Boolean(priorSync || stepsLegacy);
  const rangeFrom = options?.force || !hasPriorSync ? maxFrom : rollingFrom;

  try {
    const { aggregates, scopes } = await adapter.aggregateDaily(rangeFrom, to, metrics);

    for (const scope of scopes) {
      await setProviderScope(db, userId, adapter.id, scope.metric, scope.state, scope.detail);
    }

    for (const row of aggregates) {
      await setDailyAggregate(db, userId, {
        localDate: row.localDate,
        metric: row.metric,
        value: row.value,
        unit: row.unit,
        source: row.source,
        provider: adapter.id,
        quality: row.quality,
      });
      await upsertImportedAggregateSample(db, userId, {
        provider: adapter.id,
        metric: row.metric,
        localDate: row.localDate,
        value: row.value,
        unit: row.unit,
        origin: adapter.id,
        quality: row.quality,
      });
    }

    const stillNeedsAuth = scopes.every((s) => s.state === 'notRequested');
    if (stillNeedsAuth) {
      const detail = scopes[0]?.detail ?? 'Tap Connect Apple Health to allow access.';
      await setHealthStatus(db, userId, adapter.id, 'notRequested', detail);
      return { provider: adapter.id, state: 'notRequested', detail, aggregateCount: 0 };
    }

    const available = scopes.some((s) => s.state === 'available');
    const denied = scopes.every((s) => s.state === 'revokedOrUnavailable');
    const errored = scopes.every((s) => s.state === 'error');
    const state: AccessState = denied
      ? 'revokedOrUnavailable'
      : errored
        ? 'error'
        : available
          ? 'available'
          : 'noData';
    const detail = available
      ? `Synced ${aggregates.length} daily total${aggregates.length === 1 ? '' : 's'} from ${adapter.label}.`
      : denied
        ? scopes[0]?.detail ?? 'Access denied in Apple Health.'
        : errored
          ? scopes[0]?.detail ?? 'Sync failed.'
          : `Connected to ${adapter.label}, but no samples were found for the selected metrics.`;

    // Only advance cursors after a completed read pass (not while still needing auth).
    if (state === 'available' || state === 'noData') {
      await setProviderCursor(db, userId, adapter.id, 'health_sync', to);
      if (metrics.includes('steps')) {
        await setProviderCursor(db, userId, adapter.id, 'steps', to);
      }
    }

    await setHealthStatus(db, userId, adapter.id, state, detail);
    lastForegroundSyncAt = Date.now();
    return { provider: adapter.id, state, detail, aggregateCount: aggregates.length };
  } catch (error) {
    const mapped = humanizeHealthError(error);
    await setHealthStatus(db, userId, adapter.id, mapped.state, mapped.detail);
    return { provider: adapter.id, state: mapped.state, detail: mapped.detail, aggregateCount: 0 };
  }
}

/**
 * Throttled sync for AppState `active` — keeps Apple Health fresh without
 * re-querying on every brief background flip.
 */
export async function runHealthSyncOnForeground(db: Db, userId: string): Promise<SyncResult | null> {
  const now = Date.now();
  if (now - lastForegroundSyncAt < FOREGROUND_THROTTLE_MS) return null;
  if (!(await hasRequestedHealthAccess(db, userId))) return null;
  lastForegroundSyncAt = now;
  return runHealthSync(db, userId);
}

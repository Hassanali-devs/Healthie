import { useCallback, useState } from 'react';
import { Platform } from 'react-native';
import { getHealthStatus, setHealthPref } from '@/src/data/db';
import { liveActivities } from '@/src/liveActivities';
import { useApp } from '@/src/state/app';
import { SYNC_METRICS } from './provider';
import { connectAndSync, hasRequestedHealthAccess } from './sync';

export type HealthLinkState = 'unknown' | 'disconnected' | 'connecting' | 'connected' | 'empty';

/**
 * One-tap Apple Health / Health Connect link for Progress, Today, and Health hub.
 * Opens the system permission sheet directly — no nested Settings maze.
 */
export function useConnectHealth() {
  const { db, account } = useApp();
  const [state, setState] = useState<HealthLinkState>('unknown');
  const [detail, setDetail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const providerLabel = Platform.OS === 'ios' ? 'Apple Health' : 'Health Connect';

  const refresh = useCallback(async () => {
    if (!db || !account) {
      setState('disconnected');
      return;
    }
    const rows = await getHealthStatus(db, account.id);
    const provider = Platform.OS === 'ios' ? 'healthkit' : 'health_connect';
    const row = rows.find((item) => item.provider === provider);
    if (!row || row.state === 'notRequested' || row.state === 'unsupported') {
      setState('disconnected');
      setDetail(null);
      return;
    }
    if (row.state === 'available') {
      setState('connected');
      setDetail(row.detail);
      return;
    }
    if (row.state === 'noData' || row.state === 'requested') {
      setState('empty');
      setDetail(row.detail);
      return;
    }
    // error / revoked — still offer reconnect
    const linked = await hasRequestedHealthAccess(db, account.id);
    setState(linked ? 'empty' : 'disconnected');
    setDetail(row.detail);
  }, [db, account]);

  const connect = useCallback(async () => {
    if (!db || !account || busy) return;
    setBusy(true);
    setState('connecting');
    setDetail(null);
    void liveActivities.startHealth({
      provider: providerLabel,
      title: 'Syncing',
      detail: `Connecting ${providerLabel}…`,
      done: false,
    });
    try {
      for (const metric of SYNC_METRICS) {
        await setHealthPref(db, account.id, metric, true);
      }
      void liveActivities.updateHealth({
        provider: providerLabel,
        title: 'Syncing',
        detail: 'Pulling recent metrics…',
        done: false,
      });
      const result = await connectAndSync(db, account.id);
      setDetail(result.detail);
      if (result.state === 'available') setState('connected');
      else if (result.state === 'noData' || result.state === 'requested') setState('empty');
      else if (result.state === 'notRequested') setState('disconnected');
      else setState('disconnected');
      void liveActivities.endHealth(
        {
          provider: providerLabel,
          title: result.state === 'available' ? 'Synced' : 'Done',
          detail: result.detail || 'Health sync finished',
          done: true,
        },
        false,
      );
    } catch {
      void liveActivities.endHealth(
        {
          provider: providerLabel,
          title: 'Sync failed',
          detail: 'Try again from Health settings',
          done: true,
        },
        true,
      );
      setState('disconnected');
    } finally {
      setBusy(false);
    }
  }, [db, account, busy, providerLabel]);

  return {
    state,
    detail,
    busy,
    providerLabel,
    needsConnect: state === 'disconnected' || state === 'unknown',
    refresh,
    connect,
  };
}

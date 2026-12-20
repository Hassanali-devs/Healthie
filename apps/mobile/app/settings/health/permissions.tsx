import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform } from 'react-native';
import { getHealthPrefs, setHealthPref } from '@/src/data/db';
import { HEALTH_METRICS, SYNC_METRICS } from '@/src/health/provider';
import { useApp } from '@/src/state/app';
import { Button, Note, Screen, StackHeader, Title } from '@/src/ui/kit';
import { CheckLine } from '@/src/ui/CheckLine';
import { PressScale } from '@/src/ui/motion';

export default function HealthPermissions() {
  const { db, account } = useApp();
  const [prefs, setPrefs] = useState<Record<string, boolean>>({});
  const load = useCallback(() => {
    if (db && account) getHealthPrefs(db, account.id).then(setPrefs);
  }, [db, account]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const connectHref = Platform.OS === 'ios' ? '/settings/health/apple' : '/settings/health/samsung';

  return (
    <Screen footer={<Button label="Open system connection" variant="soft" onPress={() => router.push(connectHref as never)} />}>
      <StackHeader title="Data controls" />
      <Title>What FLEX syncs</Title>
      <Note
        title="Your phone decides access"
        body="Choose what FLEX should sync here. To allow or remove access itself, open the system connection below."
      />
      {HEALTH_METRICS.map((metric) => {
        const syncable = (SYNC_METRICS as readonly string[]).includes(metric.id);
        return (
          <PressScale
            key={metric.id}
            accessibilityRole="switch"
            accessibilityState={{ checked: !!prefs[metric.id], disabled: !syncable }}
            sense="select"
            onPress={async () => {
              if (!db || !account || !syncable) return;
              await setHealthPref(db, account.id, metric.id, !prefs[metric.id]);
              load();
            }}
            style={{ minHeight: 48, justifyContent: 'center', opacity: syncable ? 1 : 0.45 }}
          >
            <CheckLine checked={!!prefs[metric.id]} label={metric.label} detail={syncable ? undefined : 'Coming later'} />
          </PressScale>
        );
      })}
    </Screen>
  );
}

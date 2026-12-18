import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, Text } from 'react-native';
import { getHealthPrefs, setHealthPref } from '@/src/data/db';
import { HEALTH_METRICS, SYNC_METRICS } from '@/src/health/provider';
import { useApp } from '@/src/state/app';
import { Button, Note, Screen, StackHeader, Title } from '@/src/ui/kit';
import { PressScale } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';

export default function HealthPermissions() {
  const theme = useTheme();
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
      <Title>Per type</Title>
      <Note
        title="App preferences vs system grants"
        body="Toggles below mark what FLEX should sync. They do not grant HealthKit or Health Connect access — use Connect on the Apple Health / Health Connect screen for OS permissions."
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
            <Text style={{ color: theme.ink }}>
              {prefs[metric.id] ? '●' : '○'} {metric.label}
              {!syncable ? ' (later)' : ''}
            </Text>
          </PressScale>
        );
      })}
    </Screen>
  );
}

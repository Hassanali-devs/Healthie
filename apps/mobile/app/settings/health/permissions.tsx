import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { getHealthPrefs, setHealthPref } from '@/src/data/db';
import { HEALTH_METRICS } from '@/src/health/provider';
import { useApp } from '@/src/state/app';
import { Note, Screen, StackHeader, Title } from '@/src/ui/kit';
import { PressScale } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';

export default function HealthPermissions() {
  const theme = useTheme();
  const { db, account } = useApp();
  const [prefs, setPrefs] = useState<Record<string, boolean>>({});
  const load = useCallback(() => { if (db && account) getHealthPrefs(db, account.id).then(setPrefs); }, [db, account]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  return (
    <Screen>
      <StackHeader title="Data controls" />
      <Title subtitle="These switches are feature preferences. They are not operating-system grants, and they do not bypass a denied permission.">Per type</Title>
      <Note title="No native grant is stored" body="Turning a type on only records that you want it later. This build cannot read or write that type." />
      {HEALTH_METRICS.map((metric) => (
        <PressScale
          key={metric.id}
          accessibilityRole="switch"
          accessibilityState={{ checked: !!prefs[metric.id] }}
          sense="select"
          onPress={async () => {
            if (!db || !account) return;
            await setHealthPref(db, account.id, metric.id, !prefs[metric.id]);
            load();
          }}
          style={{ minHeight: 48, justifyContent: 'center' }}
        >
          <Text style={{ color: theme.ink }}>{prefs[metric.id] ? '●' : '○'} {metric.label}</Text>
        </PressScale>
      ))}
    </Screen>
  );
}

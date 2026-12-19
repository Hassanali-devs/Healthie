import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { addWater, deleteWater, waterTotal } from '@/src/data/db';
import { todayISO } from '@/src/data/dates';
import { useApp } from '@/src/state/app';
import { GLASS_ML, HydrationStage } from '@/src/ui/water/HydrationStage';
import { useUnits } from '@/src/units/useUnits';
import { refreshHomeWidgets } from '@/src/widgets/sync';

const WATER_GOAL_ML = 3000;

export default function Water() {
  const { db, account, profile, plan } = useApp();
  const units = useUnits();
  const [log, setLog] = useState<{ total: number; lastId: string | null } | null>(null);
  const load = useCallback(async () => {
    if (!db || !account) return;
    setLog(await waterTotal(db, account.id, todayISO()));
  }, [db, account]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  // Wait for today's total, so the tank fills once to the right level instead of starting from zero.
  if (!log) return <View style={styles.loading} />;

  return (
    <HydrationStage
      ml={log.total}
      goalMl={WATER_GOAL_ML}
      canUndo={!!log.lastId}
      volumeUnit={units.volumeUnit}
      onVolumeUnit={(volumeUnit) => void units.patchUnits({ volumeUnit })}
      onAdd={async () => {
        if (!db || !account) return;
        await addWater(db, account.id, todayISO(), GLASS_ML);
        await load();
        void refreshHomeWidgets(db, account.id, profile, plan);
      }}
      onUndo={async () => {
        if (!db || !account || !log.lastId) return;
        await deleteWater(db, account.id, log.lastId);
        await load();
        void refreshHomeWidgets(db, account.id, profile, plan);
      }}
    />
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, backgroundColor: '#06101A' },
});

import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { addWater, deleteWater, waterTotal } from '@/src/data/db';
import { todayISO } from '@/src/data/dates';
import { sense } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { FinePrint, Stage, StageCTA, StageLink, leaveStage } from '@/src/ui/cinematic';
import { useTheme } from '@/src/ui/theme';

export default function Water() {
  const theme = useTheme();
  const { db, account } = useApp();
  const [total, setTotal] = useState(0);
  const [lastId, setLastId] = useState<string | null>(null);
  const load = useCallback(() => {
    if (!db || !account) return;
    waterTotal(db, account.id, todayISO()).then((row) => {
      setTotal(row.total);
      setLastId(row.lastId);
    });
  }, [db, account]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const liters = (total / 1000).toFixed(2);
  const pct = Math.min(100, (total / 3000) * 100);

  return (
    <Stage
      photo="smoothie"
      chapters={[
        { id: 'hydrate', label: 'Hydrate' },
        { id: 'fuel', label: 'Fuel' },
      ]}
      active={0}
      copy={{
        key: `water-${total}`,
        eyebrow: 'Water',
        title: `*${liters}* L today`,
        subtitle: 'A simple log — not a prescription or universal target.',
      }}
      onBack={leaveStage}
      footer={
        <>
          <StageCTA
            id="add"
            label="Add 250 ml"
            onPress={async () => {
              if (!db || !account) return;
              await addWater(db, account.id, todayISO(), 250);
              void sense.play('success');
              load();
            }}
          />
          <StageLink
            label={lastId ? 'Undo last pour' : 'Nothing to undo'}
            onPress={async () => {
              if (!db || !account || !lastId) return;
              await deleteWater(db, account.id, lastId);
              load();
            }}
          />
        </>
      }
    >
      <View style={styles.card}>
        <View style={styles.stats}>
          <View>
            <Text style={styles.statLabel}>Logged</Text>
            <Text style={styles.statValue}>{total} ml</Text>
          </View>
          <View style={styles.statDivider} />
          <View>
            <Text style={styles.statLabel}>Reference</Text>
            <Text style={styles.statValue}>3.0 L</Text>
          </View>
        </View>
        <View style={[styles.track, { backgroundColor: 'rgba(255,255,255,0.12)' }]}>
          <View style={[styles.fill, { backgroundColor: theme.primary, width: `${pct}%` }]} />
        </View>
        <Text style={styles.meta}>Visual reference only — bar does not set a goal.</Text>
      </View>
      <FinePrint>Water does not change calorie targets or meal confirmations.</FinePrint>
    </Stage>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 28,
    padding: 18,
    marginBottom: 12,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  stats: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  statLabel: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  statValue: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    marginTop: 4,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.4,
  },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    height: 36,
    backgroundColor: 'rgba(255,255,255,0.18)',
    marginHorizontal: 20,
  },
  track: { height: 8, borderRadius: 999, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 999 },
  meta: { color: 'rgba(255,255,255,0.5)', marginTop: 12, fontSize: 13, fontWeight: '600', lineHeight: 18 },
});

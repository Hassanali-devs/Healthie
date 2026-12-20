import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { RunChrome } from '@/src/run/components/RunChrome';
import { RecentRunRow } from '@/src/run/components/RecentRunRow';
import { RunMark } from '@/src/run/components/RunMark';
import { listRunPoints, listRuns } from '@/src/run/db';
import { formatDistance } from '@/src/run/metrics';
import { unitsOf } from '@/src/units/prefs';
import { runTokens } from '@/src/run/tokens';
import type { RunPoint, RunSession } from '@/src/run/types';
import { useApp } from '@/src/state/app';
import { Icon, Screen } from '@/src/ui/kit';
import { PressScale } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';

type Filter = 'all' | 'week' | 'month';
type KindFilter = 'any' | 'outdoor' | 'indoor';

export default function RunLog() {
  const theme = useTheme();
  const { db, account, profile } = useApp();
  const unit = unitsOf(profile).distanceUnit;
  const [runs, setRuns] = useState<RunSession[]>([]);
  const [loadedAt, setLoadedAt] = useState(() => Date.now());
  const [pointMap, setPointMap] = useState<Record<string, RunPoint[]>>({});
  const [filter, setFilter] = useState<Filter>('all');
  const [kindFilter, setKindFilter] = useState<KindFilter>('any');
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    if (!db || !account) return;
    const recent = await listRuns(db, account.id, 80);
    setRuns(recent);
    setLoadedAt(Date.now());
    const entries = await Promise.all(recent.slice(0, 12).map(async (run) => [run.id, await listRunPoints(db, run.id)] as const));
    setPointMap(Object.fromEntries(entries));
  }, [db, account]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const filtered = useMemo(() => {
    const now = loadedAt;
    return runs.filter((run) => {
      const age = now - new Date(run.startedAt).getTime();
      if (filter === 'week' && age > 7 * 24 * 60 * 60 * 1000) return false;
      if (filter === 'month' && age > 30 * 24 * 60 * 60 * 1000) return false;
      if (kindFilter !== 'any' && (run.kind ?? 'outdoor') !== kindFilter) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return run.title.toLowerCase().includes(q) || run.localDate.includes(q);
      }
      return true;
    });
  }, [runs, filter, kindFilter, query, loadedAt]);

  const totalKm = filtered.reduce((sum, run) => sum + run.distanceM, 0);

  return (
    <Screen>
      <RunChrome
        title="Run Log"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/run'))}
        right={
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <PressScale accessibilityRole="button" accessibilityLabel="Run analytics" onPress={() => router.push('/run/analytics')} style={styles.circle}>
              <Icon name="progress" color={runTokens.colors.primary} size={18} />
            </PressScale>
            <PressScale accessibilityRole="button" accessibilityLabel="Add manual run" onPress={() => router.push('/run/manual')} style={styles.circle}>
              <RunMark name="plus" tone="lime" size={18} />
            </PressScale>
          </View>
        }
      />

      <View style={styles.summary}>
        <Text style={{ color: theme.ink, fontSize: 28, fontWeight: '900', fontStyle: 'italic', fontVariant: ['tabular-nums'] }}>{filtered.length}</Text>
        <Text style={{ color: theme.muted }}>runs</Text>
        <View style={styles.dot} />
        <Text style={{ color: theme.ink, fontSize: 28, fontWeight: '900', fontStyle: 'italic', fontVariant: ['tabular-nums'] }}>{formatDistance(totalKm, unit, 1)}</Text>
        <Text style={{ color: theme.muted }}>{unit}</Text>
      </View>

      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search title or date"
        placeholderTextColor={theme.muted}
        style={[styles.search, { backgroundColor: runTokens.colors.surface, color: theme.ink }]}
      />

      <View style={styles.filters}>
        {([
          { id: 'all' as const, label: 'All' },
          { id: 'week' as const, label: '7 days' },
          { id: 'month' as const, label: '30 days' },
        ]).map((item) => {
          const selected = filter === item.id;
          return (
            <PressScale
              key={item.id}
              onPress={() => setFilter(item.id)}
              style={[styles.chip, { backgroundColor: selected ? theme.primary : runTokens.colors.surface }]}
            >
              <Text style={{ color: selected ? theme.onPrimary : theme.ink, fontWeight: '700' }}>{item.label}</Text>
            </PressScale>
          );
        })}
      </View>

      <View style={styles.filters}>
        {([
          { id: 'any' as const, label: 'All types', color: theme.primary },
          { id: 'outdoor' as const, label: 'Outdoor', color: theme.primary },
          { id: 'indoor' as const, label: 'Indoor', color: '#45C8EE' },
        ]).map((item) => {
          const selected = kindFilter === item.id;
          return (
            <PressScale
              key={item.id}
              onPress={() => setKindFilter(item.id)}
              style={[styles.chip, { backgroundColor: selected ? item.color : runTokens.colors.surface }]}
            >
              <Text style={{ color: selected ? '#050708' : theme.ink, fontWeight: '700' }}>{item.label}</Text>
            </PressScale>
          );
        })}
      </View>

      {filtered.length ? (
        filtered.map((run) => (
          <RecentRunRow
            key={run.id}
            run={run}
            points={pointMap[run.id] ?? []}
            onPress={() => router.push({ pathname: '/run/detail', params: { id: run.id } })}
          />
        ))
      ) : (
        <View style={[styles.empty, { backgroundColor: runTokens.colors.surface }]}>
          <RunMark name="history" tone="white" size={28} />
          <Text style={{ color: theme.ink, fontWeight: '800', fontSize: 18, marginTop: 12 }}>No runs yet</Text>
          <Text style={{ color: theme.muted, marginTop: 6, lineHeight: 20, textAlign: 'center' }}>
            Start an outdoor run or add a manual entry to build your log.
          </Text>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  circle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: runTokens.colors.surface,
  },
  summary: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 14 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#2C3638', marginHorizontal: 4 },
  search: { borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 10 },
  filters: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  chip: { borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10 },
  empty: { borderRadius: 22, padding: 24, alignItems: 'center', marginTop: 8 },
});

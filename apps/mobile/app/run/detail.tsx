import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { SymbolView } from 'expo-symbols';
import { Platform, Share, StyleSheet, Text, View } from 'react-native';
import { RunChrome, RunIconButton } from '@/src/run/components/RunChrome';
import { RunInsights } from '@/src/run/components/RunInsights';
import { RunMap } from '@/src/run/components/RunMap';
import { RunMark } from '@/src/run/components/RunMark';
import { getRunDetail } from '@/src/run/db';
import { formatClockHms, formatDistance, formatElevationGain, formatPaceFor, formatSpeed, paceSecPerKm, paceUnit, speedUnit } from '@/src/run/metrics';
import { unitsOf } from '@/src/units/prefs';
import { runTokens } from '@/src/run/tokens';
import type { RunSessionDetail } from '@/src/run/types';
import { EffortGraph } from '@/src/run/components/EffortGraph';
import { resultLabel } from '@/src/run/workouts/engine';
import { useApp } from '@/src/state/app';
import { Screen } from '@/src/ui/kit';
import { PressScale } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';

type Tab = 'overview' | 'splits';

export default function RunDetail() {
  const theme = useTheme();
  const { db, profile } = useApp();
  const unit = unitsOf(profile).distanceUnit;
  const lengthUnit = unitsOf(profile).lengthUnit;
  const params = useLocalSearchParams<{ id?: string }>();
  const [detail, setDetail] = useState<RunSessionDetail | null>(null);
  const [tab, setTab] = useState<Tab>('overview');
  const [replayIndex, setReplayIndex] = useState(0);

  useEffect(() => {
    if (!db || typeof params.id !== 'string') return;
    void getRunDetail(db, params.id).then((row) => {
      setDetail(row);
      setReplayIndex(row?.points.length ? row.points.length - 1 : 0);
    });
  }, [db, params.id]);

  const pace = useMemo(
    () => (detail ? paceSecPerKm(detail.distanceM, detail.durationMs) : null),
    [detail],
  );

  if (!detail) {
    return (
      <Screen>
        <Text style={{ color: theme.muted }}>Loading…</Text>
      </Screen>
    );
  }

  const replayPoints = detail.points.slice(0, Math.max(1, replayIndex + 1));
  const fastest = detail.laps.reduce<(typeof detail.laps)[number] | null>((best, lap) => {
    if (lap.paceSecPerKm == null) return best;
    if (!best || (best.paceSecPerKm != null && lap.paceSecPerKm < best.paceSecPerKm)) return lap;
    return best;
  }, null);

  const indoor = detail.kind === 'indoor';
  const avgKmh = detail.durationMs > 0 ? detail.distanceM / 1000 / (detail.durationMs / 3_600_000) : 0;
  const sourceLabel = indoor
    ? detail.distanceSource === 'manual'
      ? 'Treadmill display'
      : detail.distanceSource === 'sensor'
        ? 'Motion sensor'
        : 'Treadmill speed'
    : 'Phone GPS';

  const share = async () => {
    await Share.share({
      message: `FLEX ${indoor ? 'indoor run' : 'run'} · ${formatDistance(detail.distanceM, unit)} ${unit} in ${formatClockHms(detail.durationMs)} · ${formatPaceFor(pace, unit)} ${paceUnit(unit)}`,
    });
  };

  return (
    <Screen>
      <RunChrome
        title={detail.title || 'Run details'}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/run/log'))}
        right={
          <RunIconButton label="Share" onPress={share}>
            <RunMark name="share" tone="white" size={16} />
          </RunIconButton>
        }
      />

      {indoor ? (
        <View style={styles.indoorPanel}>
          <View style={styles.indoorIcon}>
            {Platform.OS === 'ios' ? (
              <SymbolView name="figure.run.treadmill" size={34} tintColor="#45C8EE" weight="semibold" />
            ) : (
              <Text style={{ color: '#45C8EE', fontWeight: '900' }}>INDOOR</Text>
            )}
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.indoorEyebrow}>INDOOR RUN · NO GPS</Text>
            <Text style={[styles.indoorBig, { color: theme.ink }]}>{avgKmh > 0 ? formatSpeed(avgKmh, unit) : '—'} <Text style={{ fontSize: 15, color: theme.muted }}>{speedUnit(unit)} avg</Text></Text>
            <Text style={{ color: theme.muted, fontSize: 12, marginTop: 2 }}>Distance from {sourceLabel.toLowerCase()}</Text>
          </View>
        </View>
      ) : (
        <RunMap points={replayPoints} height={240} showRoute lock="locked" />
      )}

      {!indoor && detail.points.length > 2 ? (
        <View style={styles.replay}>
          <PressScale
            accessibilityRole="button"
            onPress={() => setReplayIndex((i) => Math.max(0, i - Math.ceil(detail.points.length / 20)))}
            style={[styles.replayBtn, { backgroundColor: runTokens.colors.surface }]}
          >
            <Text style={{ color: theme.ink, fontWeight: '700' }}>−</Text>
          </PressScale>
          <Text style={{ color: theme.muted, flex: 1, textAlign: 'center' }}>
            Replay {replayIndex + 1}/{detail.points.length}
          </Text>
          <PressScale
            accessibilityRole="button"
            onPress={() => setReplayIndex((i) => Math.min(detail.points.length - 1, i + Math.ceil(detail.points.length / 20)))}
            style={[styles.replayBtn, { backgroundColor: runTokens.colors.surface }]}
          >
            <Text style={{ color: theme.ink, fontWeight: '700' }}>+</Text>
          </PressScale>
        </View>
      ) : null}

      {detail.workout ? (
        <View style={[styles.workout, { backgroundColor: runTokens.colors.surface }]}>
          <Text style={{ color: theme.ink, fontWeight: '800' }}>{resultLabel(detail.workout, detail.durationMs)}</Text>
          <EffortGraph phases={detail.workout.phases} height={44} />
        </View>
      ) : null}

      <View style={styles.tabs}>
        {([
          { id: 'overview' as const, label: 'Overview' },
          { id: 'splits' as const, label: 'Splits' },
        ]).map((item) => {
          const selected = tab === item.id;
          return (
            <PressScale
              key={item.id}
              onPress={() => setTab(item.id)}
              style={[styles.tab, { backgroundColor: selected ? theme.primary : runTokens.colors.surface }]}
            >
              <Text style={{ color: selected ? theme.onPrimary : theme.ink, fontWeight: '800' }}>{item.label}</Text>
            </PressScale>
          );
        })}
      </View>

      {tab === 'overview' ? (
        <View style={styles.grid}>
          <Stat label="Distance" value={`${formatDistance(detail.distanceM, unit)} ${unit}`} />
          <Stat label="Time" value={formatClockHms(detail.durationMs)} />
          <Stat label="Avg pace" value={`${formatPaceFor(pace, unit)} ${paceUnit(unit)}`} />
          <Stat label="Energy" value={`${Math.round(detail.calories)} kcal · est.`} />
          {indoor ? (
            <Stat label="Steps" value={detail.steps > 0 ? detail.steps.toLocaleString('en-US') : '—'} />
          ) : (
            <Stat label="Elevation" value={formatElevationGain(detail.elevGainM, lengthUnit)} />
          )}
          {detail.avgHr ? <Stat label="Heart rate" value={`${Math.round(detail.avgHr)} bpm avg`} /> : null}
          <Stat label="Date" value={detail.localDate} />
          <Stat label="Source" value={sourceLabel} />
        </View>
      ) : null}
      {tab === 'overview' ? (
        <RunInsights db={db} run={detail} unit={unit} lengthUnit={lengthUnit} ageYears={profile?.ageYears ?? null} splits={false} />
      ) : (
        <View style={[styles.splits, { backgroundColor: runTokens.colors.surface }]}>
          {detail.laps.length ? (
            detail.laps.map((lap) => {
              const isFastest = fastest?.index === lap.index;
              return (
                <View key={lap.index} style={styles.splitRow}>
                  <Text style={{ color: theme.muted, width: 48 }}>{lap.index} {unit}</Text>
                  <Text style={{ color: isFastest ? theme.primary : theme.ink, fontWeight: '800', flex: 1 }}>
                    {formatPaceFor(lap.paceSecPerKm, unit)} {paceUnit(unit)}
                  </Text>
                  <Text style={{ color: theme.muted }}>{formatClockHms(lap.durationMs)}</Text>
                </View>
              );
            })
          ) : (
            <Text style={{ color: theme.muted }}>No 1 {unit} splits for this run.</Text>
          )}
        </View>
      )}
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: runTokens.colors.surface }]}>
      <Text style={{ color: theme.muted, fontSize: 12, fontWeight: '600' }}>{label}</Text>
      <Text style={{ color: theme.ink, fontWeight: '800', marginTop: 6, fontVariant: ['tabular-nums'] }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  indoorPanel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 18,
    borderRadius: 24,
    backgroundColor: 'rgba(69,200,238,0.08)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(69,200,238,0.35)',
  },
  indoorIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(69,200,238,0.14)',
  },
  indoorEyebrow: { color: '#45C8EE', fontSize: 11, fontWeight: '900', letterSpacing: 1.4 },
  indoorBig: { fontSize: 30, fontWeight: '900', fontStyle: 'italic', marginTop: 4, fontVariant: ['tabular-nums'] },
  workout: { borderRadius: 18, padding: 14, gap: 12, marginTop: 10 },
  replay: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  replayBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  tabs: { flexDirection: 'row', gap: 8, marginVertical: 14 },
  tab: { flex: 1, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stat: { width: '47.5%', borderRadius: 16, padding: 14 },
  splits: { borderRadius: 18, padding: 14 },
  splitRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#2C3638' },
});

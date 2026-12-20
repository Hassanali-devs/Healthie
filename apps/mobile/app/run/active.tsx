import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ElevationSpark } from '@/src/run/components/ElevationSpark';
import { LiveControlDock } from '@/src/run/components/LiveControlDock';
import { RunMap } from '@/src/run/components/RunMap';
import { cine, Eyebrow, Fade, Glass, Glow, StatusPill } from '@/src/run/components/Cinematic';
import { RunMark } from '@/src/run/components/RunMark';
import { IndoorLive } from '@/src/run/components/IndoorLive';
import { getActiveRun, getRunDetail, getRunPrefs } from '@/src/run/db';
import { formatClockHms, formatDistance, formatElevationGain, formatPaceFor, paceUnit } from '@/src/run/metrics';
import { unitsOf } from '@/src/units/prefs';
import { useRunStore } from '@/src/run/store';
import { PhaseCard } from '@/src/run/components/PhaseCard';
import { RunAlert, type RunAlertKind } from '@/src/run/components/RunAlert';
import { endWatchRun, useWatchLink } from '@/src/run/watch';
import { liveHeart, liveTarget } from '@/src/run/liveCoach';
import { useApp } from '@/src/state/app';
import { PressScale } from '@/src/ui/motion';
import { VoiceToggle } from '@/src/voice';

type Focus = 'map' | 'stats' | 'splits';

export default function ActiveRun() {
  const insets = useSafeAreaInsets();
  const { height: winH } = useWindowDimensions();
  const { db, account, profile } = useApp();
  const live = useRunStore();
  const rehydrate = useRunStore((s) => s.rehydrate);
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState(false);
  const [focus, setFocus] = useState<Focus>('map');
  const { ask } = useLocalSearchParams<{ ask?: string }>();
  const asked = useRef(false);

  useFocusEffect(
    useCallback(() => {
      if (!db || !account) return;
      if (live.runId) return;
      void (async () => {
        const active = await getActiveRun(db, account.id);
        if (!active) {
          router.replace('/run');
          return;
        }
        const detail = await getRunDetail(db, active.id);
        if (!detail) return;
        const prefs = detail.kind === 'indoor' ? await getRunPrefs(db, account.id) : null;
        const prefsUnits = unitsOf(profile);
        await rehydrate(
          db,
          detail,
          profile?.weightKg ?? null,
          prefs ? { speedKmh: prefs.treadmillKmh, inclinePct: prefs.inclinePct, strideM: prefs.strideM, heightCm: profile?.heightCm ?? null } : undefined,
          { distanceUnit: prefsUnits.distanceUnit, lengthUnit: prefsUnits.lengthUnit },
        );
      })();
    }, [db, account, live.runId, rehydrate, profile]),
  );

  const paused = live.status === 'paused';
  const workout = live.workout;
  // A guided run needs room for the phase card.
  const mapHeight = Math.round(winH * (workout ? 0.4 : 0.5));
  const tight = !!workout && winH < 740;

  const onPause = async () => {
    if (!db || busy || locked) return;
    setBusy(true);
    try {
      await live.pause(db);
    } finally {
      setBusy(false);
    }
  };

  const onResume = async () => {
    if (!db || busy || locked) return;
    setBusy(true);
    try {
      await live.resume(db);
    } finally {
      setBusy(false);
    }
  };

  const finishNow = async () => {
    if (!db || busy) return;
    setBusy(true);
    try {
      const detail = await live.finish(db, profile?.weightKg ?? null);
      endWatchRun();
      if (detail) router.replace({ pathname: '/run/complete', params: { id: detail.id } });
    } finally {
      setBusy(false);
    }
  };

  const confirmFinish = () => {
    if (locked) return;
    Alert.alert('Finish run?', 'Save this session and open your summary.', [
      { text: 'Keep running', style: 'cancel' },
      { text: 'Finish', onPress: () => void finishNow() },
    ]);
  };

  // The Watch is a remote: its taps are deliberate, so the screen lock doesn't apply. Finish is confirmed on the Watch.
  useWatchLink({
    pause: () => db && void live.pause(db),
    resume: () => db && void live.resume(db),
    skip: () => db && live.skipPhase(db),
    finish: () => void finishNow(),
    keep: () => {
      if (live.askTreadmill) useRunStore.setState({ askTreadmill: false });
      else if (live.status === 'paused') void (db && live.resume(db));
    },
  });

  // Tapping "Finish run" on a "Still running?" notification lands here.
  useEffect(() => {
    if (ask !== 'finish' || asked.current || !live.runId) return;
    asked.current = true;
    confirmFinish();
  });

  const heart = liveHeart(live);
  const target = liveTarget(live);
  const alertKind: RunAlertKind | null = live.askTreadmill ? 'treadmill' : paused && (live.pausedBy === 'auto' || live.pausedBy === 'vehicle') ? live.pausedBy : null;
  const alert = alertKind ? (
    <RunAlert
      kind={alertKind}
      onFinish={confirmFinish}
      onKeep={alertKind === 'vehicle' ? onResume : alertKind === 'treadmill' ? () => useRunStore.setState({ askTreadmill: false }) : undefined}
    />
  ) : null;

  const onDiscard = () => {
    Alert.alert('Discard this run?', live.kind === 'indoor' ? 'This indoor session will be deleted.' : 'Your distance and route will be deleted.', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => {
          if (!db) return;
          endWatchRun();
          void live.discard(db).then(() => router.replace('/run'));
        },
      },
    ]);
  };

  const controls = paused ? (
    <View style={styles.pauseActions}>
      {alert}
      <PressScale accessibilityRole="button" sense="commit" onPress={onResume} style={styles.resume}>
        <RunMark name="play" tone="white" size={16} style={{ tintColor: '#050708' }} />
        <Text style={styles.resumeText}>Resume</Text>
      </PressScale>
      <View style={styles.pauseRow}>
        <PressScale accessibilityRole="button" onPress={confirmFinish} style={styles.secondary}>
          <RunMark name="flag" tone="white" size={15} />
          <Text style={styles.secondaryText}>End run</Text>
        </PressScale>
        <PressScale accessibilityRole="button" onPress={onDiscard} style={styles.secondary}>
          <RunMark name="discard" tone="white" size={15} />
          <Text style={styles.secondaryText}>Discard</Text>
        </PressScale>
      </View>
    </View>
  ) : (
    <View>
      {alert}
      <LiveControlDock locked={locked} paused={false} onToggleLock={() => setLocked((v) => !v)} onPrimary={onPause} onStop={confirmFinish} />
    </View>
  );

  if (live.kind === 'indoor') {
    return (
      <IndoorLive
        source={live.indoorSource ?? 'treadmill'}
        paused={paused}
        locked={locked}
        distanceM={live.distanceM}
        durationMs={live.durationMs}
        calories={live.calories}
        currentPaceSecPerKm={live.currentPaceSecPerKm}
        avgPaceSecPerKm={live.avgPaceSecPerKm}
        steps={live.steps}
        cadenceSpm={live.cadenceSpm}
        strideM={live.strideM}
        motionGranted={live.motion === 'granted'}
        speedKmh={live.speedKmh}
        inclinePct={live.inclinePct}
        onSpeed={(kmh) => db && account && live.setTreadmill(db, account.id, { speedKmh: kmh })}
        onIncline={(pct) => db && account && live.setTreadmill(db, account.id, { inclinePct: pct })}
        onMinimize={() => router.replace('/run')}
        workout={workout}
        onSkip={() => db && live.skipPhase(db)}
        heartBpm={heart}
        footer={controls}
        headerAccessory={<VoiceToggle size={36} />}
        distanceUnit={unitsOf(profile).distanceUnit}
        lengthUnit={unitsOf(profile).lengthUnit}
      />
    );
  }

  const accent = paused ? cine.amber : cine.lime;
  const fromHealth = live.distanceSource === 'health';
  const gpsColor = fromHealth ? cine.lime : live.gps === 'locked' ? cine.lime : live.gps === 'denied' ? '#FF606D' : cine.muted;
  const gpsLabel = fromHealth ? 'HEALTH' : live.gps === 'locked' ? 'GPS' : live.gps === 'denied' ? 'GPS OFF' : 'GPS…';

  const chrome = (
    <View style={[styles.chrome, { paddingTop: insets.top + 6 }]}>
      <PressScale accessibilityRole="button" accessibilityLabel="Minimize" onPress={() => router.replace('/run')} style={styles.iconBtn}>
        <RunMark name="back" tone="white" size={18} />
      </PressScale>
      <View style={styles.titleWrap}>
        <Eyebrow color={cine.soft}>{focus === 'stats' ? 'Live Stats' : focus === 'splits' ? 'Splits' : (workout?.name ?? 'Outdoor Run')}</Eyebrow>
        <StatusPill label={paused ? 'PAUSED' : 'LIVE'} color={accent} live={!paused} />
      </View>
      <View style={styles.chromeRight}>
        <View style={styles.gpsPill}>
          <View style={[styles.gpsDot, { backgroundColor: gpsColor }]} />
          <Text style={[styles.gpsLabel, { color: gpsColor }]}>{gpsLabel}</Text>
        </View>
        <VoiceToggle size={36} />
      </View>
    </View>
  );

  return (
    <View style={styles.root}>
      {focus === 'map' ? (
        <View style={{ height: mapHeight }}>
          <RunMap
            points={live.points}
            height={mapHeight}
            showRoute={live.setup?.routeVisible !== false}
            lock={live.gps}
            paused={paused}
            bleed
          />
          <Fade
            id="mapTop"
            stops={[
              [0, '#06090A', 0.9],
              [0.22, '#06090A', 0.25],
              [0.4, '#06090A', 0],
            ]}
          />
          <Fade
            id="mapFloor"
            stops={[
              [0.45, '#06090A', 0],
              [0.8, '#06090A', 0.7],
              [1, '#06090A', 1],
            ]}
          />
        </View>
      ) : (
        <>
          <Glow id="activeGlow" color={accent} cx={0.1} cy={0} r={0.9} opacity={0.14} />
          <View style={{ height: insets.top + 64 }} />
        </>
      )}

      {chrome}

      <View style={[styles.content, focus === 'map' ? { marginTop: -96 } : null]}>
        <Segment focus={focus} onChange={setFocus} />
        {workout ? (
          <PhaseCard
            workout={workout}
            durationMs={live.durationMs}
            accent={accent}
            disabled={paused || locked}
            unit={unitsOf(profile).distanceUnit}
            target={target}
            onSkip={() => db && live.skipPhase(db)}
          />
        ) : null}

        {focus === 'stats' ? (
          <>
            <View style={styles.cardGrid}>
              {heart != null ? (
                <StatCard icon="heart" value={`${heart}`} unit="bpm" label="Heart Rate" hint="Apple Watch" />
              ) : (
                <StatCard icon="pace" value={formatPaceFor(live.avgPaceSecPerKm, unitsOf(profile).distanceUnit)} unit={paceUnit(unitsOf(profile).distanceUnit)} label="Avg Pace" />
              )}
              <StatCard icon="pace" value={formatPaceFor(live.currentPaceSecPerKm, unitsOf(profile).distanceUnit)} unit={paceUnit(unitsOf(profile).distanceUnit)} label="Current Pace" />
              <StatCard
                icon="target"
                value={formatDistance(live.distanceM, unitsOf(profile).distanceUnit)}
                unit={unitsOf(profile).distanceUnit}
                label="Distance"
                hint={fromHealth ? 'Apple Health' : live.healthDistanceM != null ? 'GPS · Health checked' : undefined}
              />
              <StatCard icon="calories" value={`${Math.round(live.calories)}`} unit="kcal" label="Calories" hint="Estimated" />
            </View>
            {workout ? null : <Glass style={styles.elevCard}>
              <View style={styles.elevHead}>
                <View style={styles.elevTitle}>
                  <RunMark name="flag" tone="lime" size={16} />
                  <Text style={styles.cardTitle}>Elevation</Text>
                </View>
                <Text style={styles.elevValue}>{formatElevationGain(live.elevGainM, unitsOf(profile).lengthUnit)}</Text>
              </View>
              <ElevationSpark points={live.points} height={80} />
            </Glass>}
            <View style={styles.extraRow}>
              <MiniStat label="Avg pace" value={`${formatPaceFor(live.avgPaceSecPerKm, unitsOf(profile).distanceUnit)}`} unit={paceUnit(unitsOf(profile).distanceUnit)} />
              <MiniStat label="Steps" value={live.steps.toLocaleString('en-US')} />
              <MiniStat label="Cadence" value={live.cadenceSpm != null ? `${live.cadenceSpm}` : '—'} unit="spm" />
            </View>
          </>
        ) : focus === 'splits' ? (
          <Glass style={styles.splitsCard}>
            {live.splitsCompleted > 0 ? (
              (() => {
                const unit = unitsOf(profile).distanceUnit;
                const splitKm = (live.splitM || 1000) / 1000;
                const times = live.splitTimesMs.map((at, i) => at - (i ? live.splitTimesMs[i - 1]! : 0));
                const best = times.length > 1 ? Math.min(...times) : null;
                return Array.from({ length: live.splitsCompleted }, (_, i) => i).map((i) => {
                  const ms = times[i];
                  const pace = ms != null ? ms / 1000 / splitKm : live.avgPaceSecPerKm;
                  return (
                    <View key={i} style={styles.splitRow}>
                      <Text style={styles.splitKm}>{unit.toUpperCase()} {i + 1}</Text>
                      <Text style={styles.splitPace}>{formatPaceFor(pace, unit)} {paceUnit(unit)}</Text>
                      <Text style={styles.splitTag}>{ms == null ? 'avg' : ms === best ? 'best' : ''}</Text>
                    </View>
                  );
                });
              })()
            ) : (
              <>
                <Eyebrow>First split</Eyebrow>
                <Text style={styles.splitEmpty}>
                  {formatDistance(live.distanceM, unitsOf(profile).distanceUnit)} / 1.00 {unitsOf(profile).distanceUnit} — your first split lands at the next {unitsOf(profile).distanceUnit === 'mi' ? 'mile' : 'kilometer'}.
                </Text>
                <View style={styles.splitTrack}>
                  <View style={[styles.splitFill, { width: `${Math.min(100, (live.distanceM / (live.splitM || 1000)) * 100)}%` }]} />
                </View>
              </>
            )}
          </Glass>
        ) : (
          <>
            <Text style={[styles.distance, workout ? { fontSize: tight ? 44 : 60, lineHeight: tight ? 48 : 64 } : null]}>
              {formatDistance(live.distanceM, unitsOf(profile).distanceUnit)}
              <Text style={[styles.distanceUnit, { color: accent }]}> {unitsOf(profile).distanceUnit.toUpperCase()}</Text>
            </Text>
            <Glass style={styles.metricRow}>
              <Metric label="Time" value={formatClockHms(live.durationMs)} />
              <View style={styles.metricRule} />
              <Metric label={`Pace ${paceUnit(unitsOf(profile).distanceUnit)}`} value={formatPaceFor(live.currentPaceSecPerKm, unitsOf(profile).distanceUnit)} />
              <View style={styles.metricRule} />
              {heart != null ? <Metric label="bpm" value={`${heart}`} /> : <Metric label="kcal" value={`${Math.round(live.calories)}`} />}
            </Glass>
            {workout ? null : (
              <View style={{ marginTop: 10 }}>
                <ElevationSpark points={live.points} height={44} />
              </View>
            )}
          </>
        )}
      </View>

      <View style={{ flex: 1 }} />

      <View style={{ paddingHorizontal: 16, paddingBottom: Math.max(insets.bottom, 10) }}>
        {controls}
      </View>
    </View>
  );
}

function Segment({ focus, onChange }: { focus: Focus; onChange: (f: Focus) => void }) {
  return (
    <Glass style={styles.segment}>
      {(
        [
          { id: 'stats' as const, label: 'Stats' },
          { id: 'splits' as const, label: 'Splits' },
          { id: 'map' as const, label: 'Map' },
        ] as const
      ).map((item) => {
        const selected = focus === item.id;
        return (
          <PressScale
            key={item.id}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(item.id)}
            style={[styles.segItem, selected ? styles.segSelected : null]}
          >
            <Text style={[styles.segText, { color: selected ? '#050708' : cine.soft }]}>{item.label}</Text>
          </PressScale>
        );
      })}
    </Glass>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

function MiniStat({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <Glass style={styles.mini}>
      <Text style={styles.miniValue}>
        {value}
        {unit ? <Text style={styles.unit}> {unit}</Text> : null}
      </Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </Glass>
  );
}

function StatCard({
  icon,
  value,
  unit,
  label,
  hint,
}: {
  icon: 'heart' | 'pace' | 'target' | 'calories';
  value: string;
  unit: string;
  label: string;
  hint?: string;
}) {
  return (
    <Glass style={styles.statCard}>
      <RunMark name={icon} tone={icon === 'heart' ? 'white' : 'lime'} size={18} style={icon === 'heart' ? { tintColor: '#FF606D' } : undefined} />
      <Text style={styles.statValue}>
        {value}
        <Text style={styles.unit}> {unit}</Text>
      </Text>
      <Text style={styles.metricLabel}>{label}</Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </Glass>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: cine.base },
  chrome: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(6,9,10,0.55)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  titleWrap: { alignItems: 'center', gap: 6 },
  chromeRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  gpsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 30,
    paddingHorizontal: 11,
    borderRadius: 15,
    backgroundColor: 'rgba(6,9,10,0.55)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.16)',
    minWidth: 64,
    justifyContent: 'center',
  },
  gpsDot: { width: 6, height: 6, borderRadius: 3 },
  gpsLabel: { fontSize: 10, fontWeight: '900', letterSpacing: 1.4 },
  content: { paddingHorizontal: 16 },
  segment: {
    flexDirection: 'row',
    gap: 4,
    borderRadius: 16,
    padding: 4,
    marginBottom: 12,
  },
  segItem: { flex: 1, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  segSelected: { backgroundColor: cine.lime },
  segText: { fontWeight: '800', fontSize: 13, letterSpacing: 0.2 },
  distance: {
    color: cine.ink,
    fontSize: 84,
    lineHeight: 88,
    fontWeight: '900',
    fontStyle: 'italic',
    fontVariant: ['tabular-nums'],
    letterSpacing: -3,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowRadius: 20,
  },
  distanceUnit: { fontSize: 20, fontStyle: 'normal', fontWeight: '900', letterSpacing: 2 },
  metricRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, marginTop: 6 },
  metricRule: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: cine.hairline },
  metric: { flex: 1, alignItems: 'center' },
  metricValue: { color: cine.ink, fontSize: 20, fontWeight: '900', fontStyle: 'italic', fontVariant: ['tabular-nums'], letterSpacing: -0.3 },
  metricLabel: {
    color: cine.muted,
    marginTop: 4,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.3,
    textTransform: 'uppercase',
  },
  unit: { fontSize: 12, color: cine.muted, fontWeight: '700', fontStyle: 'normal' },
  cardGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statCard: { width: '48.5%', flexGrow: 1, flexBasis: '45%', padding: 14, minHeight: 116 },
  statValue: {
    color: cine.ink,
    fontSize: 28,
    fontWeight: '900',
    fontStyle: 'italic',
    marginTop: 10,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.6,
  },
  hint: { color: cine.faint, fontSize: 11, marginTop: 4, fontWeight: '600' },
  cardTitle: { color: cine.ink, fontWeight: '800' },
  elevCard: { padding: 14, marginTop: 10 },
  elevHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  elevTitle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  elevValue: { color: cine.lime, fontWeight: '800', fontVariant: ['tabular-nums'] },
  extraRow: { flexDirection: 'row', marginTop: 10, gap: 8 },
  mini: { flex: 1, padding: 12, borderRadius: 16 },
  miniValue: { color: cine.ink, fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'] },
  splitsCard: { padding: 18, minHeight: 180 },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: cine.hairline,
  },
  splitKm: { color: cine.muted, width: 60, fontWeight: '800', fontSize: 12, letterSpacing: 1 },
  splitPace: { color: cine.ink, fontWeight: '800', flex: 1, fontSize: 16, fontVariant: ['tabular-nums'] },
  splitTag: { color: cine.faint, fontWeight: '700', fontSize: 12 },
  splitEmpty: { color: cine.soft, lineHeight: 21, marginTop: 10, fontSize: 15, fontWeight: '600' },
  splitTrack: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.08)', marginTop: 16, overflow: 'hidden' },
  splitFill: { height: 4, borderRadius: 2, backgroundColor: cine.lime },
  pauseActions: { gap: 10 },
  pauseRow: { flexDirection: 'row', gap: 10 },
  resume: {
    height: 58,
    borderRadius: 29,
    backgroundColor: cine.amber,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: cine.amber,
    shadowOpacity: 0.45,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 0 },
  },
  resumeText: { color: '#050708', fontWeight: '900', fontSize: 16, letterSpacing: 0.3 },
  secondary: {
    flex: 1,
    height: 50,
    borderRadius: 25,
    flexDirection: 'row',
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.16)',
    backgroundColor: 'rgba(255,255,255,0.05)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: { color: cine.ink, fontWeight: '800' },
});

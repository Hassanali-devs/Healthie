import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { FlexHeaderLogo } from '@/src/brand';
import { runPhotosFor } from '@/src/run/assets';
import { CinematicPhoto, cine, Eyebrow, Fade, Glow, Vignette } from '@/src/run/components/Cinematic';
import { RunMark } from '@/src/run/components/RunMark';
import { TerrainWave } from '@/src/run/components/TerrainWave';
import { runCoaching } from '@/src/run/coaching';
import { getRunPrefs } from '@/src/run/db';
import { isGpsLocked, readCurrentPoint, requestRunLocationPermission } from '@/src/run/location';
import { formatSpeed, goalLabel, speedUnit } from '@/src/run/metrics';
import { unitsOf } from '@/src/units/prefs';
import { useRunStore } from '@/src/run/store';
import { clock, workoutSeconds } from '@/src/run/workouts/engine';
import type { GpsLock } from '@/src/run/types';
import { fireHaptic } from '@/src/sense/haptics';
import { useApp } from '@/src/state/app';
import { PressScale } from '@/src/ui/motion';
import { voiceCoach } from '@/src/voice';

export default function RunCountdown() {
  const insets = useSafeAreaInsets();
  const { width: winW, height: winH } = useWindowDimensions();
  const { db, account, profile } = useApp();
  const runPhotos = runPhotosFor(profile?.sex);
  const setup = useRunStore((s) => s.setup);
  const begin = useRunStore((s) => s.begin);
  const [count, setCount] = useState(3);
  const [gps, setGps] = useState<GpsLock>('searching');
  const [gpsReady, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);
  const indoor = setup?.kind === 'indoor';
  const ready = indoor || gpsReady;

  useEffect(() => {
    let alive = true;
    if (indoor) return;
    void (async () => {
      const permission = await requestRunLocationPermission();
      if (!alive) return;
      if (permission === 'denied') {
        setGps('denied');
        setError('Location permission is required.');
        return;
      }
      for (let attempt = 0; attempt < 8; attempt += 1) {
        const current = await readCurrentPoint();
        if (!alive) return;
        if (isGpsLocked(current)) {
          setGps('locked');
          setReady(true);
          return;
        }
        setGps('searching');
        await new Promise((resolve) => setTimeout(resolve, 700));
      }
      setGps('searching');
      setReady(true);
    })();
    return () => {
      alive = false;
    };
  }, [indoor]);

  useEffect(() => {
    if (!ready || started.current) return;
    if (count <= 0) {
      started.current = true;
      void (async () => {
        if (!db || !account) {
          setError('Sign in to start a run.');
          return;
        }
        try {
          const prefs = indoor ? await getRunPrefs(db, account.id) : null;
          const units = unitsOf(profile);
          const current = useRunStore.getState().setup;
          if (profile && current) {
            const coach = await runCoaching(db, profile, current.workout?.typeId ?? null).catch(() => null);
            useRunStore.getState().configure({ ...current, coach });
          }
          await begin(db, account.id, profile?.weightKg ?? null, { heightCm: profile?.heightCm ?? null, strideM: prefs?.strideM ?? null, distanceUnit: units.distanceUnit, lengthUnit: units.lengthUnit });
          router.replace('/run/active');
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Could not start the run.');
        }
      })();
      return;
    }
    void fireHaptic('tick');
    if (count === 3 && setup?.audioCues !== false) voiceCoach.cue('runCountdown');
    const id = setTimeout(() => setCount((value) => value - 1), 1000);
    return () => clearTimeout(id);
  }, [ready, count, db, account, begin, profile, indoor, setup?.audioCues]);

  const goal = setup?.goal ?? { kind: 'open' as const, value: null };
  const workout = setup?.workout ?? null;
  const progress = ready ? (4 - Math.max(count, 0)) / 3 : 0;

  return (
    <View style={styles.root}>
      <CinematicPhoto source={indoor ? runPhotos.runnerIndoor : runPhotos.runnerCountdown} width={winW} height={winH} focusY={0.4} />
      <Fade
        id="cdFade"
        stops={[
          [0, '#06090A', 0.7],
          [0.3, '#06090A', 0.35],
          [0.6, '#06090A', 0.55],
          [1, '#06090A', 0.96],
        ]}
      />
      <Vignette id="cdVig" strength={0.75} />
      <Glow id="cdGlow" color={indoor ? cine.cyan : cine.lime} cx={0.5} cy={0.46} r={0.5} opacity={ready ? 0.22 : 0.1} />

      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <PressScale accessibilityRole="button" accessibilityLabel="Cancel" onPress={() => (router.canGoBack() ? router.back() : router.replace('/run'))} style={styles.back}>
          <RunMark name="back" tone="white" size={20} />
        </PressScale>
        <FlexHeaderLogo height={28} flush />
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.center}>
        <View style={styles.ringWrap}>
          <Svg width={188} height={188}>
            <Circle cx={94} cy={94} r={78} stroke="rgba(255,255,255,0.12)" strokeWidth={9} fill="none" />
            <Circle
              cx={94}
              cy={94}
              r={78}
              stroke={indoor ? cine.cyan : cine.lime}
              strokeOpacity={0.22}
              strokeWidth={22}
              fill="none"
              strokeDasharray={`${progress * 490} 490`}
              strokeLinecap="round"
              transform="rotate(-90 94 94)"
            />
            <Circle
              cx={94}
              cy={94}
              r={78}
              stroke={indoor ? cine.cyan : cine.lime}
              strokeWidth={9}
              fill="none"
              strokeDasharray={`${progress * 490} 490`}
              strokeLinecap="round"
              transform="rotate(-90 94 94)"
            />
          </Svg>
          <View style={styles.ringLabel}>
            <Text style={styles.ready}>{ready || indoor ? 'GET READY' : 'LOCKING GPS'}</Text>
            <Text style={styles.count}>{ready ? (count > 0 ? count : 'Go') : '…'}</Text>
          </View>
        </View>
        <View style={{ marginTop: 30, alignItems: 'center' }}>
          <Eyebrow color={cine.soft}>{indoor ? 'Indoor Run' : 'Outdoor Run'}</Eyebrow>
        </View>
        <Text style={styles.goal}>{workout ? workout.name : goalLabel(goal.kind, goal.value, unitsOf(profile).distanceUnit)}</Text>
        {workout ? (
          <Text style={styles.first}>
            {Math.round(workoutSeconds(workout) / 60)} min · starts with {workout.phases[0]!.label.toLowerCase()}, {clock(workout.phases[0]!.seconds)}
          </Text>
        ) : null}
        <View style={styles.gpsPill}>
          <View
            style={[
              styles.gpsDot,
              { backgroundColor: indoor ? cine.cyan : gps === 'locked' ? cine.lime : gps === 'denied' ? '#FF606D' : cine.amber },
            ]}
          />
          <Text style={styles.gps}>
            {indoor
              ? setup?.indoor?.source === 'sensor'
                ? 'Motion sensor · steps'
                : `Treadmill · ${formatSpeed(setup?.indoor?.speedKmh ?? 9, unitsOf(profile).distanceUnit)} ${speedUnit(unitsOf(profile).distanceUnit)} · ${(setup?.indoor?.inclinePct ?? 1).toFixed(1)}%`
              : gps === 'locked'
                ? 'GPS locked'
                : gps === 'denied'
                  ? 'Location off'
                  : 'Acquiring GPS…'}
          </Text>
        </View>
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </View>

      <View style={{ paddingBottom: Math.max(insets.bottom, 8) }}>
        <TerrainWave height={80} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: cine.base },
  top: {
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  back: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(6,9,10,0.45)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  ringWrap: { width: 188, height: 188, alignItems: 'center', justifyContent: 'center' },
  ringLabel: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  ready: { color: cine.soft, fontSize: 11, fontWeight: '900', letterSpacing: 2.4 },
  count: {
    color: cine.ink,
    fontSize: 88,
    lineHeight: 96,
    fontWeight: '900',
    fontStyle: 'italic',
    fontVariant: ['tabular-nums'],
    letterSpacing: -2,
  },
  goal: {
    color: cine.ink,
    marginTop: 6,
    fontSize: 30,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -0.8,
  },
  first: { color: cine.soft, fontSize: 14, fontWeight: '700', marginTop: 6 },
  gpsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
    paddingHorizontal: 14,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(6,9,10,0.5)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  gpsDot: { width: 7, height: 7, borderRadius: 4 },
  gps: { color: cine.soft, fontSize: 13, fontWeight: '700' },
  error: { color: '#FF6B6B', marginTop: 12 },
});

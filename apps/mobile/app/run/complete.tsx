import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, Modal, Platform, Pressable, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { runPhotosFor } from '@/src/run/assets';
import { cine, Eyebrow, Glass, RunScene } from '@/src/run/components/Cinematic';
import { RunChrome } from '@/src/run/components/RunChrome';
import { RunInsights } from '@/src/run/components/RunInsights';
import { RunMap } from '@/src/run/components/RunMap';
import { RunMark } from '@/src/run/components/RunMark';
import { correctIndoorDistance, getRunDetail, saveRunPrefs } from '@/src/run/db';
import { distanceToMeters } from '@flex/fitness-engine';
import { formatClockHms, formatDistance, formatElevationGain, formatPaceFor, formatSpeed, goalLabel, paceSecPerKm, paceUnit } from '@/src/run/metrics';
import { unitsOf } from '@/src/units/prefs';
import type { RunSessionDetail } from '@/src/run/types';
import { useRunStore } from '@/src/run/store';
import { EffortGraph } from '@/src/run/components/EffortGraph';
import { resultLabel } from '@/src/run/workouts/engine';
import { useApp } from '@/src/state/app';
import { Screen } from '@/src/ui/kit';
import { PressScale } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';

export default function RunComplete() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { db, account, profile, coachWatch } = useApp();
  const watched = useRef(false);
  const runPhotos = runPhotosFor(profile?.sex);
  const unit = unitsOf(profile).distanceUnit;
  const lengthUnit = unitsOf(profile).lengthUnit;
  const [editing, setEditing] = useState(false);
  const [draftKm, setDraftKm] = useState('');
  const [calibrated, setCalibrated] = useState<number | null>(null);
  const params = useLocalSearchParams<{ id?: string; saved?: string }>();
  const reset = useRunStore((s) => s.reset);
  const [detail, setDetail] = useState<RunSessionDetail | null>(null);

  useEffect(() => {
    if (!db || typeof params.id !== 'string') return;
    void getRunDetail(db, params.id).then(setDetail);
  }, [db, params.id]);

  // A run that just finished: the coach looks at it once (heart rate, pace, how it went).
  useEffect(() => {
    if (!detail || params.saved === '1' || watched.current) return;
    watched.current = true;
    coachWatch('run');
  }, [detail, params.saved, coachWatch]);

  if (!detail) {
    return (
      <Screen>
        <Text style={{ color: theme.muted }}>Loading run…</Text>
      </Screen>
    );
  }

  const pace = paceSecPerKm(detail.distanceM, detail.durationMs);
  const goal = goalLabel(detail.goalKind, detail.goalValue, unit);
  const goalHit =
    detail.goalValue != null &&
    (detail.goalKind === 'distance' ? detail.distanceM >= detail.goalValue * 1000 : detail.goalKind === 'time' && detail.durationMs >= detail.goalValue * 60_000);
  const headline = detail.workout
    ? `${detail.workout.name}: ${resultLabel(detail.workout, detail.durationMs).toLowerCase()}.`
    : detail.goalKind === 'open'
      ? detail.title || 'Great run. Saved on this device.'
      : goalHit
        ? `Great job! You hit your ${goal} goal.`
        : `Good work towards your ${goal} goal.`;
  const alreadySaved = params.saved === '1';

  const indoor = detail.kind === 'indoor';
  const avgKmh = detail.durationMs > 0 ? detail.distanceM / 1000 / (detail.durationMs / 3_600_000) : 0;
  const sourceLabel =
    detail.distanceSource === 'manual'
      ? 'Matched to treadmill display'
      : detail.distanceSource === 'sensor'
        ? 'Motion sensor · steps × stride'
        : 'Treadmill speed';

  const openEdit = () => {
    setDraftKm(formatDistance(detail.distanceM, unit));
    setEditing(true);
  };

  const saveDistance = async () => {
    const shown = Number(draftKm.replace(',', '.'));
    const meters = distanceToMeters(shown, unit);
    if (!db || !Number.isFinite(shown) || shown <= 0 || meters > 100_000) return;
    Keyboard.dismiss();
    const wasSensor = detail.distanceSource === 'sensor';
    const next = await correctIndoorDistance(db, detail.id, meters);
    if (wasSensor && account && detail.steps > 50) {
      const stride = Math.max(0.4, Math.min(2, meters / detail.steps));
      await saveRunPrefs(db, account.id, { strideM: Math.round(stride * 100) / 100 });
      setCalibrated(Math.round(stride * 100) / 100);
    }
    if (next) setDetail(next);
    setEditing(false);
  };

  const share = async () => {
    const message = `FLEX ${indoor ? 'indoor run' : 'run'} · ${formatDistance(detail.distanceM, unit)} ${unit} in ${formatClockHms(detail.durationMs)} · ${formatPaceFor(pace, unit)} ${paceUnit(unit)}`;
    await Share.share({ message });
  };

  const saveAndDone = () => {
    reset();
    router.replace('/run');
  };

  return (
    <RunScene id="complete" photo={indoor ? runPhotos.runnerIndoor : runPhotos.runnerFront} band={420} focusY={0.28} photoOpacity={0.55}>
      <RunChrome title="Complete" onBack={alreadySaved ? () => router.replace('/run') : undefined} />

      <View style={styles.hero}>
        <View style={styles.badge}>
          <RunMark name="check" tone="white" size={30} style={{ tintColor: '#050708' }} />
        </View>
        <View style={{ marginTop: 18 }}>
          <Eyebrow color={cine.soft}>Session saved on device</Eyebrow>
        </View>
        <Text style={styles.title}>Run Complete!</Text>
        <Text style={{ color: cine.soft, marginTop: 6, textAlign: 'center', lineHeight: 20, fontWeight: '600' }}>
          {headline}
        </Text>
      </View>

      <Text style={styles.bigDistance}>
        {formatDistance(detail.distanceM, unit)}
        <Text style={styles.bigUnit}> {unit.toUpperCase()}</Text>
      </Text>

      <Glass style={styles.stats}>
        <HeroStat value={formatClockHms(detail.durationMs)} label="Time" />
        <View style={[styles.vdiv, { backgroundColor: cine.hairline }]} />
        <HeroStat value={formatPaceFor(pace, unit)} label={`Avg ${paceUnit(unit)}`} />
        <View style={[styles.vdiv, { backgroundColor: cine.hairline }]} />
        <HeroStat value={`${Math.round(detail.calories)}`} label="kcal" />
      </Glass>

      {detail.workout ? (
        <Glass style={styles.workoutCard}>
          <EffortGraph phases={detail.workout.phases} height={48} />
        </Glass>
      ) : null}

      {indoor ? (
        <Glass style={styles.indoorCard}>
          <View style={styles.indoorHead}>
            <View style={styles.indoorIcon}>
              {Platform.OS === 'ios' ? (
                <SymbolView name="figure.run.treadmill" size={22} tintColor={cine.cyan} weight="semibold" />
              ) : (
                <RunMark name="pace" tone="lime" size={18} />
              )}
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.indoorTitle}>Indoor run</Text>
              <Text style={styles.indoorSub}>{sourceLabel}</Text>
            </View>
          </View>
          <View style={styles.indoorStats}>
            <IndoorStat value={avgKmh > 0 ? formatSpeed(avgKmh, unit) : '—'} label={unit === 'mi' ? 'Avg mph' : 'Avg km/h'} />
            <IndoorStat value={detail.steps > 0 ? detail.steps.toLocaleString('en-US') : '—'} label="Steps" />
            <IndoorStat
              value={detail.steps > 0 && detail.durationMs > 60_000 ? String(Math.round(detail.steps / (detail.durationMs / 60_000))) : '—'}
              label="Cadence"
            />
          </View>
          <PressScale accessibilityRole="button" onPress={openEdit} style={styles.adjust}>
            <Text style={styles.adjustText}>Match treadmill display</Text>
          </PressScale>
          {calibrated ? <Text style={styles.calibrated}>Stride calibrated to {lengthUnit === 'in' ? `${(calibrated * 39.3701).toFixed(1)} in` : `${calibrated.toFixed(2)} m`} for your next indoor run.</Text> : null}
        </Glass>
      ) : (
        <>
          <View style={{ marginTop: 14 }}>
            <RunMap points={detail.points} height={200} showRoute lock="locked" />
          </View>

          <View style={styles.secondaryStats}>
            <Text style={styles.secondaryLabel}>Elevation gain</Text>
            <Text style={styles.secondaryValue}>{formatElevationGain(detail.elevGainM, lengthUnit)}</Text>
          </View>
        </>
      )}

      <RunInsights db={db} run={detail} unit={unit} lengthUnit={lengthUnit} ageYears={profile?.ageYears ?? null} />

      <View style={styles.actions}>
        {alreadySaved ? (
          <PressScale
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/run/detail', params: { id: detail.id } })}
            style={[styles.save, { backgroundColor: theme.primary }]}
          >
            <RunMark name="check" tone="white" size={16} style={{ tintColor: theme.onPrimary }} />
            <Text style={{ color: theme.onPrimary, fontWeight: '800' }}>Details</Text>
          </PressScale>
        ) : (
          <PressScale accessibilityRole="button" sense="commit" onPress={saveAndDone} style={[styles.save, { backgroundColor: theme.primary }]}>
            <RunMark name="check" tone="white" size={16} style={{ tintColor: theme.onPrimary }} />
            <Text style={{ color: theme.onPrimary, fontWeight: '800' }}>Save Run</Text>
          </PressScale>
        )}
        <PressScale
          accessibilityRole="button"
          onPress={share}
          style={[styles.share, { borderColor: 'rgba(255,255,255,0.16)' }]}
        >
          <RunMark name="share" tone="white" size={16} />
          <Text style={{ color: theme.ink, fontWeight: '800' }}>Share</Text>
        </PressScale>
      </View>

      <Modal visible={editing} transparent animationType="slide" onRequestClose={() => setEditing(false)}>
        <View style={styles.sheetBackdrop}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => setEditing(false)} style={StyleSheet.absoluteFill} />
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Treadmill distance</Text>
            <Text style={styles.sheetBody}>Enter what your treadmill shows. Calories scale to match{detail.distanceSource === 'sensor' ? ', and your stride is calibrated' : ''}.</Text>
            <View style={styles.inputRow}>
              <TextInput
                value={draftKm}
                onChangeText={setDraftKm}
                keyboardType="decimal-pad"
                autoFocus
                selectTextOnFocus
                style={styles.input}
                accessibilityLabel={`Distance in ${unit === 'mi' ? 'miles' : 'kilometres'}`}
              />
              <Text style={styles.inputUnit}>{unit}</Text>
            </View>
            <PressScale accessibilityRole="button" sense="commit" onPress={saveDistance} style={styles.sheetSave}>
              <Text style={{ color: '#050708', fontWeight: '900', fontSize: 16 }}>Save distance</Text>
            </PressScale>
          </View>
        </View>
      </Modal>
    </RunScene>
  );
}

function IndoorStat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.indoorValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function HeroStat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.heroStat}>
      <Text style={{ color: cine.ink, fontSize: 19, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', marginTop: 28, marginBottom: 10 },
  badge: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: cine.lime,
    shadowColor: cine.lime,
    shadowOpacity: 0.6,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 0 },
  },
  title: {
    color: cine.ink,
    fontSize: 40,
    fontWeight: '900',
    fontStyle: 'italic',
    marginTop: 4,
    letterSpacing: -1.2,
  },
  workoutCard: { padding: 16, marginTop: 10 },
  bigDistance: {
    color: cine.ink,
    textAlign: 'center',
    fontSize: 72,
    lineHeight: 80,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -2.4,
    fontVariant: ['tabular-nums'],
    marginBottom: 12,
  },
  bigUnit: { fontSize: 18, fontStyle: 'normal', color: cine.lime, letterSpacing: 2 },
  stats: {
    flexDirection: 'row',
    paddingVertical: 16,
    paddingHorizontal: 8,
  },
  statLabel: {
    color: cine.muted,
    marginTop: 4,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.3,
    textTransform: 'uppercase',
  },
  secondaryLabel: { color: cine.muted, fontWeight: '700' },
  secondaryValue: { color: cine.ink, fontWeight: '800', fontVariant: ['tabular-nums'] },
  heroStat: { flex: 1, alignItems: 'center' },
  vdiv: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch' },
  secondaryStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    marginBottom: 8,
  },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  indoorCard: { padding: 16, marginTop: 14, borderColor: 'rgba(69,200,238,0.3)' },
  indoorHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  indoorIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(69,200,238,0.14)',
  },
  indoorTitle: { color: cine.ink, fontSize: 18, fontWeight: '900', fontStyle: 'italic' },
  indoorSub: { color: cine.muted, fontSize: 12, fontWeight: '600', marginTop: 2 },
  indoorStats: { flexDirection: 'row', marginTop: 16 },
  indoorValue: { color: cine.ink, fontSize: 20, fontWeight: '900', fontStyle: 'italic', fontVariant: ['tabular-nums'] },
  adjust: {
    marginTop: 16,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(69,200,238,0.14)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(69,200,238,0.5)',
  },
  adjustText: { color: cine.cyan, fontWeight: '900', fontSize: 14 },
  calibrated: { color: cine.lime, fontSize: 12, fontWeight: '700', marginTop: 10, textAlign: 'center' },
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.64)', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingHorizontal: 20,
    paddingTop: 10,
    backgroundColor: '#0E1314',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cine.hairline,
  },
  sheetHandle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.18)', marginBottom: 16 },
  sheetTitle: { color: cine.ink, fontSize: 24, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.6 },
  sheetBody: { color: cine.soft, fontSize: 14, lineHeight: 20, marginTop: 6 },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 18 },
  input: {
    flex: 1,
    color: cine.ink,
    fontSize: 48,
    fontWeight: '900',
    fontStyle: 'italic',
    fontVariant: ['tabular-nums'],
    paddingVertical: 6,
    borderBottomWidth: 2,
    borderBottomColor: cine.cyan,
  },
  inputUnit: { color: cine.muted, fontSize: 18, fontWeight: '800', marginBottom: 14 },
  sheetSave: {
    marginTop: 22,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: cine.cyan,
  },
  save: {
    flex: 1.3,
    height: 54,
    shadowColor: '#C7FF32',
    shadowOpacity: 0.4,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 0 },
    borderRadius: 27,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  share: {
    flex: 1,
    height: 54,
    borderRadius: 27,
    borderWidth: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.05)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});

import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { runPhotos } from '@/src/run/assets';
import { cine, Eyebrow, RunScene } from '@/src/run/components/Cinematic';
import { RunChrome, RunIconButton } from '@/src/run/components/RunChrome';
import { RunMark } from '@/src/run/components/RunMark';
import { isGpsLocked, readCurrentPoint, requestRunLocationPermission } from '@/src/run/location';
import { useRunStore } from '@/src/run/store';
import { runTokens } from '@/src/run/tokens';
import type { GpsLock, RunGoalKind } from '@/src/run/types';
import { PressScale } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';
import { useApp } from '@/src/state/app';
import { UnitPills } from '@/src/units/UnitPills';
import { unitsOf } from '@/src/units/prefs';
import { useUnits } from '@/src/units/useUnits';
import { formatPaceFor, paceUnit } from '@/src/run/metrics';

const DISTANCE_PRESETS_KM = [3, 5, 8, 10];
const DISTANCE_PRESETS_MI = [2, 3, 5, 6];
const TIME_PRESETS = [20, 30, 45, 60];
const PACE_PRESETS = [330, 360, 390, 420, 450];

type SetupTab = 'quick' | 'goal';

export default function RunSetup() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ mode?: string }>();
  const { profile } = useApp();
  const unitsApi = useUnits();
  const units = unitsOf(profile);
  const distanceUnit = unitsApi.distanceUnit;
  const DISTANCE_PRESETS = distanceUnit === 'mi' ? DISTANCE_PRESETS_MI : DISTANCE_PRESETS_KM;
  const configure = useRunStore((s) => s.configure);
  const walk = params.mode === 'walk';
  const [tab, setTab] = useState<SetupTab>(walk ? 'quick' : 'goal');
  const [goalKind, setGoalKind] = useState<RunGoalKind>(walk ? 'open' : 'distance');
  const [goalValue, setGoalValue] = useState<number | null>(walk ? null : distanceUnit === 'mi' ? 3 : 5);
  const [audioCues, setAudioCues] = useState(true);
  const [routeVisible] = useState(true);
  const [paceGoal, setPaceGoal] = useState<number | null>(360);
  const [gps, setGps] = useState<GpsLock>('unknown');
  const [sheet, setSheet] = useState<'pace' | 'audio' | 'distance' | 'duration' | null>(null);

  useEffect(() => {
    void (async () => {
      const lock = await requestRunLocationPermission();
      setGps(lock);
      if (lock === 'denied') return;
      const current = await readCurrentPoint();
      setGps(isGpsLocked(current) ? 'locked' : 'searching');
    })();
  }, []);

  const start = () => {
    const kind = tab === 'quick' ? 'open' : goalKind;
    const value = tab === 'quick' ? null : goalValue;
    configure({
      goal: { kind, value: kind === 'open' || value == null ? null : distanceUnit === 'mi' ? value * 1.609344 : value },
      audioCues,
      paceGoalSecPerKm: paceGoal,
      routeVisible,
      distanceUnit,
      lengthUnit: units.lengthUnit,
    });
    router.push('/run/countdown');
  };

  const paceLabel = paceGoal ? `${formatPaceFor(paceGoal, distanceUnit)} ${paceUnit(distanceUnit)}` : 'Off';
  const distanceLabel = goalKind === 'distance' && goalValue != null ? `${Number(goalValue).toFixed(2)} ${distanceUnit}` : 'Off';
  const durationLabel = goalKind === 'time' && goalValue != null ? `${goalValue} min` : 'Off';
  const estKcal =
    goalKind === 'distance' && goalValue != null ? `~ ${Math.round((distanceUnit === 'mi' ? goalValue * 1.609344 : goalValue) * 70 * 1.036)} kcal` : 'Estimated live';

  const headline =
    tab === 'quick' || goalKind === 'open'
      ? 'Open run'
      : goalKind === 'distance'
        ? `${Number(goalValue ?? 0).toFixed(1)} ${distanceUnit}`
        : `${goalValue ?? 0} min`;

  return (
    <RunScene id="setup" photo={runPhotos.runnerFront} band={380} focusY={0.3} photoOpacity={0.5}>
      <RunChrome
        title="Outdoor Run"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/run'))}
        right={
          <RunIconButton label="Audio" onPress={() => setSheet('audio')}>
            <RunMark name="music" tone="white" size={16} />
          </RunIconButton>
        }
      />

      <View style={styles.headline}>
        <Eyebrow color={cine.soft}>{tab === 'quick' ? 'Quick run' : 'Today’s target'}</Eyebrow>
        <Text style={styles.headlineText}>{headline}</Text>
        <Text style={styles.headlineSub}>
          {paceGoal ? `Target pace ${paceLabel}` : 'Run by feel — no pace target'}
        </Text>
      </View>

      <View style={{ paddingHorizontal: 20, marginBottom: 8 }}>
        <UnitPills
          value={distanceUnit}
          options={[{ value: 'km', label: 'km' }, { value: 'mi', label: 'mi' }]}
          onChange={(next) => {
            if (goalKind === 'distance' && goalValue != null) {
              setGoalValue(next === 'mi' ? Math.round((goalValue / 1.609344) * 10) / 10 : Math.round(goalValue * 1.609344 * 10) / 10);
            }
            void unitsApi.patchUnits({ distanceUnit: next });
          }}
        />
      </View>

      <View style={styles.tabs}>
        {(
          [
            { id: 'quick' as const, label: 'Quick Run' },
            { id: 'goal' as const, label: 'Set Goal' },
          ] as const
        ).map((item) => {
          const selected = tab === item.id;
          return (
            <PressScale
              key={item.id}
              onPress={() => {
                setTab(item.id);
                if (item.id === 'quick') {
                  setGoalKind('open');
                  setGoalValue(null);
                } else if (goalKind === 'open') {
                  setGoalKind('distance');
                  setGoalValue(distanceUnit === 'mi' ? 3 : 5);
                }
              }}
              style={[styles.tab, selected ? styles.tabOn : null]}
            >
              <Text style={{ color: selected ? '#000' : '#F5F7F6', fontWeight: '800', fontSize: 13 }}>{item.label}</Text>
            </PressScale>
          );
        })}
        <View style={[styles.tab, { opacity: 0.35 }]}>
          <Text style={{ color: '#F5F7F6', fontWeight: '800', fontSize: 13 }}>Intervals</Text>
        </View>
      </View>

      {tab === 'goal' ? (
        <>
          <SettingsRow icon="target" title="Distance" value={distanceLabel} onPress={() => { setGoalKind('distance'); if (goalValue == null) setGoalValue(distanceUnit === 'mi' ? 3 : 5); setSheet('distance'); }} />
          <SettingsRow icon="clock" title="Duration" value={durationLabel} onPress={() => { setGoalKind('time'); if (goalValue == null) setGoalValue(30); setSheet('duration'); }} />
          <SettingsRow icon="pace" title="Pace Target" value={paceLabel} onPress={() => setSheet('pace')} />
          <View style={styles.option}>
            <View style={styles.iconWrap}>
              <RunMark name="calories" tone="lime" size={18} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#F5F7F6', fontWeight: '800' }}>Calories</Text>
              <Text style={{ color: '#AAB4B5', marginTop: 3 }}>{estKcal}</Text>
            </View>
          </View>
        </>
      ) : (
        <View style={styles.quickCard}>
          <Text style={{ color: '#F5F7F6', fontWeight: '800', fontSize: 16 }}>Open outdoor run</Text>
          <Text style={{ color: '#AAB4B5', marginTop: 6, lineHeight: 20 }}>
            No distance or time target. GPS starts after countdown.
          </Text>
          <SettingsRow icon="pace" title="Pace Target" value={paceLabel} onPress={() => setSheet('pace')} />
        </View>
      )}

      {gps === 'denied' ? (
        <Text style={styles.denied}>Location access is needed to start an outdoor run.</Text>
      ) : null}

      <PressScale
        accessibilityRole="button"
        sense="commit"
        disabled={gps === 'denied'}
        onPress={() => {
          if (gps === 'denied') {
            Alert.alert('Location needed', 'Turn on location access for FLEX to track outdoor runs.');
            return;
          }
          start();
        }}
        style={[styles.start, { opacity: gps === 'denied' ? 0.45 : 1, marginTop: 22 }]}
      >
        <RunMark name="play" tone="white" size={16} style={{ tintColor: '#000' }} />
        <Text style={{ color: '#000', fontWeight: '900', fontSize: 17, letterSpacing: 0.3 }}>Start Run</Text>
      </PressScale>

      <Modal visible={sheet != null} transparent animationType="fade" onRequestClose={() => setSheet(null)}>
        <View style={styles.sheetBackdrop}>
          <Pressable accessibilityRole="button" onPress={() => setSheet(null)} style={StyleSheet.absoluteFill} />
          <View style={[styles.sheet, { backgroundColor: theme.card, paddingBottom: Math.max(insets.bottom, 16) }]}>
            <Text style={{ color: theme.ink, fontSize: 20, fontWeight: '900', fontStyle: 'italic', marginBottom: 12 }}>
              {sheet === 'pace' ? 'Pace goal' : sheet === 'audio' ? 'Audio cues' : sheet === 'distance' ? 'Distance' : 'Duration'}
            </Text>
            {sheet === 'pace' ? (
              <View style={styles.presets}>
                <PressScale onPress={() => setPaceGoal(null)} style={[styles.chip, { backgroundColor: paceGoal == null ? theme.primary : theme.input }]}>
                  <Text style={{ color: paceGoal == null ? theme.onPrimary : theme.ink, fontWeight: '700' }}>Off</Text>
                </PressScale>
                {PACE_PRESETS.map((sec) => (
                  <PressScale key={sec} onPress={() => setPaceGoal(sec)} style={[styles.chip, { backgroundColor: paceGoal === sec ? theme.primary : theme.input }]}>
                    <Text style={{ color: paceGoal === sec ? theme.onPrimary : theme.ink, fontWeight: '700' }}>
                      {formatPaceFor(sec, distanceUnit)}
                    </Text>
                  </PressScale>
                ))}
              </View>
            ) : null}
            {sheet === 'audio' ? (
              <View style={styles.presets}>
                <PressScale onPress={() => setAudioCues(true)} style={[styles.chip, { backgroundColor: audioCues ? theme.primary : theme.input }]}>
                  <Text style={{ color: audioCues ? theme.onPrimary : theme.ink, fontWeight: '700' }}>On</Text>
                </PressScale>
                <PressScale onPress={() => setAudioCues(false)} style={[styles.chip, { backgroundColor: !audioCues ? theme.primary : theme.input }]}>
                  <Text style={{ color: !audioCues ? theme.onPrimary : theme.ink, fontWeight: '700' }}>Off</Text>
                </PressScale>
              </View>
            ) : null}
            {sheet === 'distance' ? (
              <View style={styles.presets}>
                {DISTANCE_PRESETS.map((km) => (
                  <PressScale key={km} onPress={() => setGoalValue(km)} style={[styles.chip, { backgroundColor: goalValue === km ? theme.primary : theme.input }]}>
                    <Text style={{ color: goalValue === km ? theme.onPrimary : theme.ink, fontWeight: '700' }}>{km} {distanceUnit}</Text>
                  </PressScale>
                ))}
              </View>
            ) : null}
            {sheet === 'duration' ? (
              <View style={styles.presets}>
                {TIME_PRESETS.map((min) => (
                  <PressScale key={min} onPress={() => setGoalValue(min)} style={[styles.chip, { backgroundColor: goalValue === min ? theme.primary : theme.input }]}>
                    <Text style={{ color: goalValue === min ? theme.onPrimary : theme.ink, fontWeight: '700' }}>{min} min</Text>
                  </PressScale>
                ))}
              </View>
            ) : null}
            <PressScale onPress={() => setSheet(null)} style={[styles.sheetClose, { backgroundColor: theme.primary }]}>
              <Text style={{ color: theme.onPrimary, fontWeight: '800' }}>Done</Text>
            </PressScale>
          </View>
        </View>
      </Modal>
    </RunScene>
  );
}

function SettingsRow({
  icon,
  title,
  value,
  onPress,
}: {
  icon: 'target' | 'clock' | 'pace' | 'calories' | 'music';
  title: string;
  value: string;
  onPress: () => void;
}) {
  return (
    <PressScale accessibilityRole="button" onPress={onPress} style={styles.option}>
      <View style={styles.iconWrap}>
        <RunMark name={icon} tone="lime" size={18} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: '#F5F7F6', fontWeight: '800' }}>{title}</Text>
        <Text style={{ color: '#AAB4B5', marginTop: 3 }}>{value}</Text>
      </View>
      <RunMark name="chevron" tone="white" size={14} />
    </PressScale>
  );
}

const glassRow = {
  backgroundColor: 'rgba(14,20,21,0.72)',
  borderWidth: StyleSheet.hairlineWidth,
  borderColor: 'rgba(255,255,255,0.09)',
} as const;

const styles = StyleSheet.create({
  headline: { marginTop: 36, marginBottom: 22 },
  headlineText: {
    color: cine.ink,
    fontSize: 64,
    lineHeight: 70,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -2.2,
    fontVariant: ['tabular-nums'],
    marginTop: 4,
  },
  headlineSub: { color: cine.soft, fontSize: 14, fontWeight: '600', marginTop: 2 },
  tabs: {
    flexDirection: 'row',
    borderRadius: 16,
    padding: 4,
    marginBottom: 14,
    ...glassRow,
  },
  tab: { flex: 1, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: '#C7FF32' },
  option: {
    borderRadius: runTokens.radius.card,
    padding: 14,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    ...glassRow,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(199,255,50,0.08)',
  },
  quickCard: { borderRadius: 18, padding: 16, marginBottom: 10, ...glassRow },
  denied: {
    color: '#FF6B6B',
    fontWeight: '700',
    fontSize: 13,
    marginTop: 16,
    lineHeight: 18,
  },
  start: {
    height: 56,
    borderRadius: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 14,
    backgroundColor: '#C7FF32',
    shadowColor: '#C7FF32',
    shadowOpacity: 0.45,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 0 },
  },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10 },
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.62)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20 },
  sheetClose: { height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
});

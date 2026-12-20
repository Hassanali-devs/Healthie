import { useKeepAwake } from 'expo-keep-awake';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressScale } from '@/src/ui/motion';
import { useApp } from '@/src/state/app';
import { runPhotosFor } from '../assets';
import { formatClockHms, formatDistance, formatPaceFor, formatSpeed, paceUnit, speedUnit } from '../metrics';
import type { IndoorSource } from '../types';
import { displaySpeed, mphToKmh, speedToKmh, type DistanceUnit, type LengthUnit } from '@flex/fitness-engine';
import { TypedValue } from '@/src/ui/TypedValue';
import { CinematicPhoto, cine, Eyebrow, Fade, Glass, Glow, StatusPill } from './Cinematic';
import { PhaseCard } from './PhaseCard';
import { RunMark } from './RunMark';
import type { RunWorkout } from '../workouts/types';

const SPEED_CHIPS_KMH = [6, 8, 10, 12];
const SPEED_CHIPS_MPH = [4, 5, 6, 7];

export type IndoorLiveProps = {
  source: IndoorSource;
  paused: boolean;
  locked: boolean;
  distanceM: number;
  durationMs: number;
  calories: number;
  currentPaceSecPerKm: number | null;
  avgPaceSecPerKm: number | null;
  steps: number;
  cadenceSpm: number | null;
  strideM: number;
  motionGranted: boolean;
  speedKmh: number;
  inclinePct: number;
  onSpeed: (kmh: number) => void;
  onIncline: (pct: number) => void;
  onMinimize: () => void;
  footer: ReactNode;
  headerAccessory?: ReactNode;
  distanceUnit?: DistanceUnit;
  lengthUnit?: LengthUnit;
  workout?: RunWorkout | null;
  onSkip?: () => void;
  /** Live heart rate from the Watch; hidden when null. */
  heartBpm?: number | null;
};

/** Treadmill / indoor live screen — no map, no GPS; every number comes from speed or the step sensor. */
export function IndoorLive(p: IndoorLiveProps) {
  // Without GPS, iOS stops our timers when the phone locks, so the screen stays on.
  useKeepAwake();
  const insets = useSafeAreaInsets();
  const { width: winW, height: winH } = useWindowDimensions();
  const runPhotos = runPhotosFor(useApp().profile?.sex);
  const band = Math.round(winH * 0.42);
  const accent = p.paused ? cine.amber : cine.cyan;
  const treadmill = p.source === 'treadmill';
  const dim = p.locked || p.paused;
  const distanceUnit = p.distanceUnit ?? 'km';
  const lengthUnit = p.lengthUnit ?? 'cm';
  const workout = p.workout ?? null;
  const chips = distanceUnit === 'mi' ? SPEED_CHIPS_MPH : SPEED_CHIPS_KMH;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.root}>
      <View style={{ height: band, position: 'absolute', left: 0, right: 0, top: 0 }}>
        <CinematicPhoto source={runPhotos.runnerIndoor} width={winW} height={band} focusY={0.38} opacity={0.6} />
        <Glow id="indoorGlow" color={accent} cx={0.15} cy={0.9} r={0.8} opacity={p.paused ? 0.14 : 0.2} />
        <Fade
          id="indoorBand"
          stops={[
            [0, '#06090A', 0.75],
            [0.3, '#06090A', 0.2],
            [0.7, '#06090A', 0.6],
            [1, '#06090A', 1],
          ]}
        />
      </View>

      <View style={[styles.chrome, { paddingTop: insets.top + 6 }]}>
        <PressScale accessibilityRole="button" accessibilityLabel="Minimize" onPress={p.onMinimize} style={styles.iconBtn}>
          <RunMark name="back" tone="white" size={18} />
        </PressScale>
        <View style={styles.titleWrap}>
          <Eyebrow color={cine.soft}>{workout?.name ?? 'Indoor Run'}</Eyebrow>
          <StatusPill label={p.paused ? 'PAUSED' : 'LIVE'} color={accent} live={!p.paused} />
        </View>
        <View style={styles.chromeRight}>
          <View style={[styles.sourcePill, { borderColor: `${cine.cyan}55` }]}>
            <View style={[styles.sourceDot, { backgroundColor: cine.cyan }]} />
            <Text style={styles.sourceText}>{treadmill ? 'TREADMILL' : 'SENSOR'}</Text>
          </View>
          {p.headerAccessory}
        </View>
      </View>

      <View style={{ height: workout ? insets.top + 72 : band - 150 }} />

      <View style={styles.content}>
        {workout ? (
          <PhaseCard workout={workout} durationMs={p.durationMs} accent={accent} disabled={dim} belt={treadmill} unit={distanceUnit} onSkip={() => p.onSkip?.()} />
        ) : null}
        <Text style={[styles.distance, workout ? { fontSize: winH < 740 ? 44 : 60, lineHeight: winH < 740 ? 48 : 64 } : null]} accessibilityLabel={`${formatDistance(p.distanceM, distanceUnit)} ${distanceUnit}`}>
          {formatDistance(p.distanceM, distanceUnit)}
          <Text style={[styles.distanceUnit, { color: accent }]}> {distanceUnit.toUpperCase()}</Text>
        </Text>

        <Glass style={styles.metricRow}>
          <Metric label="Time" value={formatClockHms(p.durationMs)} />
          <View style={styles.rule} />
          <Metric label={`Pace ${paceUnit(distanceUnit)}`} value={formatPaceFor(p.currentPaceSecPerKm, distanceUnit)} />
          <View style={styles.rule} />
          <Metric label="kcal" value={`${Math.round(p.calories)}`} />
        </Glass>

        {treadmill ? (
          <Glass style={[styles.controls, { opacity: dim ? 0.55 : 1 }]}>
            <ControlRow
              label="Speed"
              value={displaySpeed(p.speedKmh, distanceUnit)}
              display={formatSpeed(p.speedKmh, distanceUnit)}
              unit={speedUnit(distanceUnit)}
              min={displaySpeed(0, distanceUnit)}
              max={displaySpeed(25, distanceUnit)}
              disabled={dim}
              onCommit={(next) => p.onSpeed(speedToKmh(next, distanceUnit))}
              onMinus={() => p.onSpeed(p.speedKmh - (distanceUnit === 'mi' ? mphToKmh(0.1) : 0.1))}
              onPlus={() => p.onSpeed(p.speedKmh + (distanceUnit === 'mi' ? mphToKmh(0.1) : 0.1))}
            />
            {workout ? <Text style={styles.beltHint}>Match your treadmill to this</Text> : <View style={styles.chips}>
              {chips.map((shown) => {
                const kmh = distanceUnit === 'mi' ? mphToKmh(shown) : shown;
                const on = Math.abs(displaySpeed(p.speedKmh, distanceUnit) - shown) < 0.15;
                return (
                  <PressScale
                    key={shown}
                    accessibilityRole="button"
                    accessibilityLabel={`Set speed ${shown} ${speedUnit(distanceUnit)}`}
                    disabled={dim}
                    onPress={() => p.onSpeed(kmh)}
                    style={[styles.chip, on ? { backgroundColor: cine.cyan, borderColor: cine.cyan } : null]}
                  >
                    <Text style={[styles.chipText, on ? { color: '#050708' } : null]}>{shown}</Text>
                  </PressScale>
                );
              })}
            </View>}
            <View style={styles.controlRule} />
            <ControlRow
              label="Incline"
              value={p.inclinePct}
              display={p.inclinePct.toFixed(1)}
              unit="%"
              min={0}
              max={15}
              disabled={dim}
              onCommit={p.onIncline}
              onMinus={() => p.onIncline(p.inclinePct - 0.5)}
              onPlus={() => p.onIncline(p.inclinePct + 0.5)}
            />
          </Glass>
        ) : (
          <Glass style={styles.controls}>
            <View style={styles.sensorRow}>
              <SensorStat value={p.steps.toLocaleString('en-US')} label="Steps" />
              <SensorStat value={p.cadenceSpm != null ? String(p.cadenceSpm) : '—'} label="Cadence spm" />
              <SensorStat value={lengthUnit === 'in' ? (p.strideM * 39.3701).toFixed(1) : p.strideM.toFixed(2)} label={lengthUnit === 'in' ? 'Stride in' : 'Stride m'} />
            </View>
            <Text style={styles.note}>
              {p.motionGranted ? 'Distance = steps × stride. Correct it at the end to calibrate.' : 'Motion access is off — steps unavailable.'}
            </Text>
          </Glass>
        )}

        {workout ? (
          p.heartBpm != null ? (
            <View style={styles.miniRow}>
              <Mini label="Heart rate" value={String(p.heartBpm)} unit="bpm" />
            </View>
          ) : null
        ) : (
          <View style={styles.miniRow}>
            <Mini label="Avg pace" value={formatPaceFor(p.avgPaceSecPerKm, distanceUnit)} unit={paceUnit(distanceUnit)} />
            <Mini label="Steps" value={p.motionGranted && p.steps > 0 ? p.steps.toLocaleString('en-US') : '—'} />
            {p.heartBpm != null ? (
              <Mini label="Heart rate" value={String(p.heartBpm)} unit="bpm" />
            ) : (
              <Mini label="Cadence" value={p.cadenceSpm != null ? String(p.cadenceSpm) : '—'} unit="spm" />
            )}
          </View>
        )}
        <Text style={styles.footnote}>Energy estimated{treadmill ? ' from speed + incline' : ''}</Text>
      </View>

      <View style={{ flex: 1 }} />
      <View style={{ paddingHorizontal: 16, paddingBottom: Math.max(insets.bottom, 10) }}>{p.footer}</View>
    </KeyboardAvoidingView>
  );
}

function ControlRow({
  label,
  value,
  display,
  unit,
  min,
  max,
  disabled,
  onCommit,
  onMinus,
  onPlus,
}: {
  label: string;
  value: number;
  display: string;
  unit: string;
  min: number;
  max: number;
  disabled: boolean;
  onCommit: (value: number) => void;
  onMinus: () => void;
  onPlus: () => void;
}) {
  return (
    <View style={styles.controlRow}>
      <Text style={styles.controlLabel}>{label}</Text>
      <PressScale accessibilityRole="button" accessibilityLabel={`Decrease ${label}`} disabled={disabled} onPress={onMinus} style={styles.stepBtn}>
        <Text style={styles.stepGlyph}>−</Text>
      </PressScale>
      <TypedValue
        value={value}
        display={display}
        unit={unit}
        decimals={1}
        min={min}
        max={max}
        disabled={disabled}
        onCommit={onCommit}
        accessibilityLabel={`${label} ${unit}`}
        textStyle={styles.controlValue}
        unitStyle={styles.controlUnit}
      />
      <PressScale accessibilityRole="button" accessibilityLabel={`Increase ${label}`} disabled={disabled} onPress={onPlus} style={styles.stepBtn}>
        <Text style={styles.stepGlyph}>+</Text>
      </PressScale>
    </View>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

function SensorStat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.sensorValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

function Mini({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <Glass style={styles.mini}>
      <Text style={styles.miniValue}>
        {value}
        {unit ? <Text style={styles.controlUnit}> {unit}</Text> : null}
      </Text>
      <Text style={styles.metricLabel}>{label}</Text>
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
    zIndex: 2,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chromeRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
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
  sourcePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 30,
    paddingHorizontal: 11,
    borderRadius: 15,
    backgroundColor: 'rgba(6,9,10,0.55)',
    borderWidth: StyleSheet.hairlineWidth,
  },
  sourceDot: { width: 6, height: 6, borderRadius: 3 },
  sourceText: { color: cine.cyan, fontSize: 10, fontWeight: '900', letterSpacing: 1.4 },
  content: { paddingHorizontal: 16 },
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
  rule: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: cine.hairline },
  metricValue: { color: cine.ink, fontSize: 20, fontWeight: '900', fontStyle: 'italic', fontVariant: ['tabular-nums'], letterSpacing: -0.3 },
  metricLabel: { color: cine.muted, marginTop: 4, fontSize: 10, fontWeight: '800', letterSpacing: 1.3, textTransform: 'uppercase' },
  controls: { padding: 14, marginTop: 10 },
  controlRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  controlLabel: { color: cine.soft, fontSize: 11, fontWeight: '900', letterSpacing: 1.4, textTransform: 'uppercase', flex: 1 },
  controlValue: {
    color: cine.ink,
    fontSize: 26,
    fontWeight: '900',
    fontStyle: 'italic',
    fontVariant: ['tabular-nums'],
    minWidth: 112,
    textAlign: 'center',
  },
  controlUnit: { color: cine.muted, fontSize: 12, fontWeight: '700', fontStyle: 'normal' },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  stepGlyph: { color: cine.ink, fontSize: 24, fontWeight: '700', marginTop: -2 },
  chips: { flexDirection: 'row', gap: 8, marginTop: 12 },
  chip: {
    flex: 1,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.16)',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  chipText: { color: cine.soft, fontSize: 13, fontWeight: '900', fontVariant: ['tabular-nums'] },
  beltHint: { color: cine.soft, fontSize: 12, fontWeight: '700', marginTop: 8 },
  controlRule: { height: StyleSheet.hairlineWidth, backgroundColor: cine.hairline, marginVertical: 12 },
  sensorRow: { flexDirection: 'row', gap: 10 },
  sensorValue: { color: cine.ink, fontSize: 24, fontWeight: '900', fontStyle: 'italic', fontVariant: ['tabular-nums'] },
  note: { color: cine.faint, fontSize: 12, lineHeight: 17, marginTop: 10 },
  miniRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  mini: { flex: 1, padding: 12, borderRadius: 16 },
  miniValue: { color: cine.ink, fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'] },
  footnote: { color: cine.faint, fontSize: 11, fontWeight: '600', marginTop: 10, textAlign: 'center' },
});

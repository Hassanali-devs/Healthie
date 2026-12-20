import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FlexMark } from '@/src/brand';
import { PressScale } from '@/src/ui/motion';
import { runPhotosFor } from '../assets';
import { formatClockHms, formatDistance, formatPaceFor, paceUnit } from '../metrics';
import { useApp } from '@/src/state/app';
import { unitsOf } from '@/src/units/prefs';
import { useRunStore } from '../store';
import { CinematicPhoto, cine, Fade, Glow } from './Cinematic';
import { RunMark } from './RunMark';

const CARD_H = 158;

/** Home entry into the running module — cinematic photo card that turns into a live session tile. */
export function RunEntryCard({
  resume,
  stepsRemaining,
  planned,
  onPress,
}: {
  resume?: boolean;
  /** Steps left toward today's goal — shown on the card so Home doesn't need a duplicate Priority block. */
  stepsRemaining?: number;
  /** The run on today's plan, such as "5 km run". It comes before the steps. */
  planned?: string | null;
  onPress: () => void;
}) {
  const [width, setWidth] = useState(0);
  const status = useRunStore((s) => s.status);
  const distanceM = useRunStore((s) => s.distanceM);
  const durationMs = useRunStore((s) => s.durationMs);
  const pace = useRunStore((s) => s.currentPaceSecPerKm ?? s.avgPaceSecPerKm);
  const { profile } = useApp();
  const unit = unitsOf(profile).distanceUnit;
  const runPhotos = runPhotosFor(profile?.sex);

  const inMemory = status === 'active' || status === 'paused';
  const live = !!resume || inMemory;
  const paused = status === 'paused';
  const accent = paused ? cine.amber : cine.lime;
  const showSteps = !live && stepsRemaining != null && stepsRemaining > 0;

  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={live ? 'Resume run' : planned ? `Start a run, ${planned} on today’s plan` : 'Start a run'}
      sense="commit"
      onPress={onPress}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[styles.card, { borderColor: live ? `${accent}66` : cine.hairline }]}
    >
      {width > 0 ? (
        <CinematicPhoto source={runPhotos.runnerBack} width={width} height={CARD_H} focusY={0.36} />
      ) : null}
      <Fade
        id="runCardSide"
        direction="horizontal"
        stops={[
          [0, '#050708', 0.96],
          [0.42, '#050708', 0.72],
          [0.78, '#050708', 0.12],
          [1, '#050708', 0.05],
        ]}
      />
      <Fade
        id="runCardFloor"
        stops={[
          [0, '#050708', 0],
          [0.55, '#050708', 0.05],
          [1, '#050708', 0.85],
        ]}
      />
      <Glow id="runCardGlow" color={accent} cx={0.05} cy={1} r={0.9} opacity={live ? 0.26 : 0.16} />

      <View style={styles.content}>
        <View style={styles.topRow}>
          <FlexMark size={22} surface="lime" flush />
          {live && paused ? (
            <View style={[styles.pill, { borderColor: `${cine.amber}66` }]}>
              <Text style={[styles.pillText, { color: cine.amber }]}>Paused</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.bottomRow}>
          <View style={{ flex: 1 }}>
            {live && inMemory ? (
              <>
                <Text style={styles.liveDistance}>
                  {formatDistance(distanceM, unit)}
                  <Text style={[styles.liveUnit, { color: accent }]}> {unit.toUpperCase()}</Text>
                </Text>
                <View style={styles.liveMeta}>
                  <Text style={styles.metaValue}>{formatClockHms(durationMs)}</Text>
                  <View style={styles.metaDot} />
                  <Text style={styles.metaValue}>{formatPaceFor(pace, unit)} {paceUnit(unit)}</Text>
                </View>
              </>
            ) : (
              <>
                <Text style={styles.title}>{live ? 'Back to your run' : 'Run'}</Text>
                {!live && planned ? (
                  <Text style={styles.subtitle}>
                    <Text style={styles.subtitleStrong}>{planned}</Text> on today’s plan
                  </Text>
                ) : showSteps ? (
                  <Text style={styles.subtitle}>
                    <Text style={styles.subtitleStrong}>{stepsRemaining.toLocaleString('en-US')}</Text> steps to today’s goal
                  </Text>
                ) : null}
              </>
            )}
          </View>

          <View style={[styles.cta, { backgroundColor: accent, shadowColor: accent }]}>
            <RunMark name={live ? (paused ? 'play' : 'chevron') : 'play'} tone="white" size={18} style={{ tintColor: '#050708' }} />
          </View>
        </View>
      </View>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  card: {
    height: CARD_H,
    borderRadius: 26,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    backgroundColor: '#050708',
    marginBottom: 18,
  },
  content: {
    flex: 1,
    padding: 16,
    justifyContent: 'space-between',
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(5,7,8,0.55)',
  },
  pillText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase' },
  subtitle: { color: cine.soft, fontSize: 13, fontWeight: '600', marginTop: 2 },
  subtitleStrong: { color: cine.lime, fontWeight: '800', fontVariant: ['tabular-nums'] },
  bottomRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  title: {
    color: cine.ink,
    fontSize: 32,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -0.8,
  },
  liveDistance: {
    color: cine.ink,
    fontSize: 40,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -1.2,
    fontVariant: ['tabular-nums'],
  },
  liveUnit: { fontSize: 14, fontWeight: '900', fontStyle: 'normal', letterSpacing: 1.4 },
  liveMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  metaValue: { color: cine.soft, fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },
  metaDot: { width: 3, height: 3, borderRadius: 2, backgroundColor: cine.faint },
  cta: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.55,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 0 },
  },
});

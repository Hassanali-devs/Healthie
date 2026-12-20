import { displayWeight, type GoalLever, type GoalPath, type WeightUnit } from '@flex/fitness-engine';
import { Image, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { formatShortDate } from '@/src/data/dates';
import { cine, Fade, Glow } from '@/src/run/components/Cinematic';
import { PressScale, ProgressFill } from '@/src/ui/motion';

const BASE = '#050708';

const STATUS: Record<GoalPath['status'], { label: string; color: string } | null> = {
  ahead: { label: 'Ahead of pace', color: cine.lime },
  'on-pace': { label: 'On pace', color: cine.lime },
  behind: { label: 'Behind pace', color: cine.amber },
  stalled: { label: 'Stalled', color: cine.amber },
  'wrong-way': { label: 'Moving the wrong way', color: '#FF7A6B' },
  'no-trend': { label: 'Trend after 3 weigh-ins', color: cine.soft },
  reached: { label: 'Goal reached', color: cine.lime },
  'no-target': null,
};

/** Where each lever's button leads. */
export const LEVER_ACTION: Record<GoalLever['id'], { label: string; href: string }> = {
  training: { label: 'Open Train', href: '/(tabs)/train' },
  'food-logging': { label: 'Log a meal', href: '/nutrition/meal-plan' },
  calories: { label: 'Open diet plan', href: '/nutrition/meal-plan' },
  protein: { label: 'Open diet plan', href: '/nutrition/meal-plan' },
  sleep: { label: 'Log sleep', href: '/health/sleep' },
  'weigh-ins': { label: 'Weigh in', href: '/progress/weight/new' },
};

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Whether there is anything to say about the goal yet. */
export function goalPathWorthShowing(path: GoalPath): boolean {
  return path.status !== 'no-target' || path.levers.length > 0;
}

/** Start, now, target, the pace, and the one habit costing them most. */
export function GoalPathCard({
  path,
  goalLabel,
  unit,
  photo,
  onOpen,
  onLever,
}: {
  path: GoalPath;
  goalLabel: string | null;
  unit: WeightUnit;
  photo: ImageSourcePropType;
  onOpen: () => void;
  onLever: (href: string) => void;
}) {
  const say = (kg: number) => `${displayWeight(kg, unit)}`;
  const status = path.losingTooFast ? { label: 'Losing too fast', color: cine.amber } : STATUS[path.status];
  const eta = path.etaAtTrend ?? (path.status === 'no-trend' ? null : path.etaAtSafePace);
  const lever = path.levers[0] ?? null;
  const action = lever ? LEVER_ACTION[lever.id] : null;
  const hasTrack = path.startKg != null && path.currentKg != null && path.targetKg != null && path.startKg !== path.targetKg;
  const progress = hasTrack ? (path.currentKg! - path.startKg!) / (path.targetKg! - path.startKg!) : 0;

  const headline =
    path.status === 'reached'
      ? 'Goal reached'
      : path.remainingKg != null
        ? null
        : goalLabel ?? 'Your goal';

  return (
    <PressScale accessibilityRole="button" accessibilityLabel="Open your goal progress" onPress={onOpen} style={styles.card}>
      <View style={styles.photoPane} pointerEvents="none">
        <Image source={photo} style={styles.photo} resizeMode="cover" accessibilityIgnoresInvertColors />
      </View>
      <Fade id="goalSide" direction="horizontal" stops={[[0, BASE, 1], [0.42, BASE, 0.95], [0.62, BASE, 0.35], [0.8, BASE, 0]]} />
      <Fade id="goalFloor" stops={[[0.45, BASE, 0], [0.7, BASE, 0.85], [1, BASE, 1]]} />
      <Glow id="goalGlow" cx={0} cy={0} r={0.8} opacity={0.14} />

      <View style={styles.top}>
        <Text style={styles.kicker}>{goalLabel ? `YOUR GOAL · ${goalLabel.toUpperCase()}` : 'YOUR GOAL'}</Text>
        {headline ? (
          <Text style={styles.big}>{headline}</Text>
        ) : (
          <Text style={styles.big}>
            {say(path.remainingKg!)}
            <Text style={styles.bigUnit}> {unit} to go</Text>
          </Text>
        )}
        {status ? (
          <View style={styles.statusRow}>
            <View style={[styles.chip, { borderColor: `${status.color}66` }]}>
              <View style={[styles.dot, { backgroundColor: status.color }]} />
              <Text style={[styles.chipText, { color: status.color }]}>{status.label}</Text>
            </View>
            {eta && path.status !== 'reached' ? <Text style={styles.eta}>Finish ~{formatShortDate(eta)}</Text> : null}
          </View>
        ) : null}

        {hasTrack ? (
          <View style={styles.trackBlock}>
            <View style={styles.track}>
              <ProgressFill ratio={progress} color={cine.lime} height={6} />
            </View>
            <View style={styles.trackLabels}>
              <Text style={styles.trackLabel}>Start {say(path.startKg!)}</Text>
              <Text style={[styles.trackLabel, styles.trackNow]}>Now {say(path.currentKg!)}</Text>
              <Text style={styles.trackLabel}>Goal {say(path.targetKg!)}</Text>
            </View>
          </View>
        ) : null}
      </View>

      {path.losingTooFast ? (
        <Text style={styles.caution}>Faster than FLEX plans for. Eat to the plan and keep protein up.</Text>
      ) : null}

      {lever && action ? (
        <View style={styles.lever}>
          <View style={styles.leverCopy}>
            <Text style={styles.leverKicker}>BIGGEST LEVER</Text>
            <Text style={styles.leverFact} numberOfLines={2}>
              {sentence(lever.fact)}
            </Text>
          </View>
          <PressScale accessibilityRole="button" sense="commit" onPress={() => onLever(action.href)} style={styles.leverButton}>
            <Text style={styles.leverButtonText}>{action.label}</Text>
          </PressScale>
        </View>
      ) : null}
    </PressScale>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 26,
    overflow: 'hidden',
    marginBottom: 18,
    padding: 16,
    minHeight: 236,
    backgroundColor: BASE,
    borderWidth: 1,
    borderColor: 'rgba(199,255,50,0.16)',
  },
  // A portrait still, kept to the right at the card's height so the head stays in frame.
  photoPane: { position: 'absolute', top: 0, right: 0, bottom: 0, width: '50%', maxWidth: 260 },
  photo: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  top: { width: '64%' },
  kicker: { color: cine.lime, fontSize: 10, fontWeight: '800', letterSpacing: 1.3 },
  big: { color: cine.ink, marginTop: 6, fontSize: 34, lineHeight: 38, fontWeight: '900', fontStyle: 'italic', letterSpacing: -1.2, fontVariant: ['tabular-nums'] },
  bigUnit: { color: cine.soft, fontSize: 15, fontWeight: '800', fontStyle: 'normal', letterSpacing: 0 },
  statusRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    backgroundColor: 'rgba(5,7,8,0.6)',
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  chipText: { fontSize: 11, fontWeight: '900', letterSpacing: 0.4 },
  eta: { color: cine.soft, fontSize: 12, fontWeight: '800' },
  trackBlock: { marginTop: 16 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.12)' },
  trackLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6, gap: 6 },
  trackLabel: { color: cine.muted, fontSize: 11, fontWeight: '700', fontVariant: ['tabular-nums'] },
  trackNow: { color: cine.ink, fontWeight: '900' },
  caution: { color: cine.amber, fontSize: 12, lineHeight: 16, fontWeight: '700', marginTop: 10, width: '64%' },
  lever: {
    marginTop: 'auto',
    paddingTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  leverCopy: { flex: 1, minWidth: 0 },
  leverKicker: { color: cine.amber, fontSize: 9, fontWeight: '900', letterSpacing: 1.2 },
  leverFact: { color: cine.ink, fontSize: 13, lineHeight: 17, fontWeight: '700', marginTop: 2 },
  leverButton: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: cine.lime,
  },
  leverButtonText: { color: '#050708', fontSize: 13, fontWeight: '900' },
});

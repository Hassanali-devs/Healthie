import { useEffect, useRef } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { formatDayMonth } from '@/src/data/dates';
import { sense } from '@/src/sense';
import { MirrorCopy, Stage, StageCTA, StageLink, leaveStage } from '@/src/ui/cinematic';
import { useTheme } from '@/src/ui/theme';
import { UnitSwitch } from '@/src/units/UnitSwitch';
import { displayVolume, formatWater, type VolumeUnit } from '@/src/units/prefs';
import { WaterScene } from './WaterScene';
import { screenTank, useSteppedValue, useWaterTank, type WaterTank } from './WaterTank';

export const GLASS_ML = 250;

/** The hydration screen: every pour lands in a tank the size of the display, and the numbers rise with it. */
export function HydrationStage({
  ml,
  goalMl,
  canUndo,
  day,
  onAdd,
  onUndo,
  volumeUnit,
  onVolumeUnit,
}: {
  ml: number;
  goalMl: number;
  canUndo: boolean;
  /** The day being logged when it is not today. */
  day: string | null;
  onAdd: () => void;
  onUndo: () => void;
  volumeUnit: VolumeUnit;
  onVolumeUnit: (unit: VolumeUnit) => void;
}) {
  const tank = useWaterTank(ml, goalMl, screenTank);
  const announced = useRef(ml);

  useEffect(() => {
    if (announced.current === ml) return;
    announced.current = ml;
    AccessibilityInfo.announceForAccessibility(`${formatWater(ml, volumeUnit)} ${day ? `on ${formatDayMonth(day)}` : 'today'}`);
  }, [ml, volumeUnit, day]);

  function add() {
    tank.pour();
    if (ml < goalMl && ml + GLASS_ML >= goalMl) {
      tank.celebrate();
      // The button already gave its own tap; save this one for the splash.
      setTimeout(() => void sense.play('success'), tank.fallMs);
    }
    onAdd();
  }

  return (
    <Stage
      backdrop={(frame) => <WaterScene tank={tank} frame={frame} />}
      chapters={[{ id: 'hydrate', label: 'Hydrate' }]}
      active={0}
      onBack={leaveStage}
      footer={
        <>
          <StageCTA id="add" label={`Add ${formatWater(GLASS_ML, volumeUnit)}`} onPress={add} />
          <StageLink label={canUndo ? 'Undo last pour' : 'Nothing to undo'} onPress={onUndo} />
        </>
      }
    >
      <Readout day={day} tank={tank} ml={ml} goalMl={goalMl} volumeUnit={volumeUnit} onVolumeUnit={onVolumeUnit} />
    </Stage>
  );
}

/** Everything that counts. Kept apart so a running number never re-renders the stage. */
function Readout({ day, tank, ml, goalMl, volumeUnit, onVolumeUnit }: { day: string | null; tank: WaterTank; ml: number; goalMl: number; volumeUnit: VolumeUnit; onVolumeUnit: (unit: VolumeUnit) => void }) {
  const theme = useTheme();
  const { level } = tank;
  const counted = useSteppedValue(tank.amount, 10);
  // The count moves in tens, so land on the exact figure.
  const shown = Math.abs(ml - counted) < 10 ? ml : counted;
  const goal = formatWater(goalMl, volumeUnit);
  const glasses = Math.ceil((goalMl - ml) / GLASS_ML);
  const fill = useAnimatedStyle(() => ({ width: `${level.value * 100}%` }));
  const hero = displayVolume(shown, volumeUnit);

  return (
    <>
      <MirrorCopy
        tabular
        copy={{
          key: 'water',
          eyebrow: day ? `Water · ${formatDayMonth(day)}` : 'Water',
          title: `*${hero.value}* ${hero.unit}${day ? '' : ' today'}`,
          reply: glasses > 0 ? `${glasses} more ${glasses === 1 ? 'glass' : 'glasses'} to reach ${goal}.` : `That’s your ${goal} for the day.`,
        }}
      />
      <View style={styles.card}>
        <View style={styles.stats}>
          <View>
            <Text style={styles.statLabel}>Logged</Text>
            <Text style={styles.statValue}>{formatWater(shown, volumeUnit)}</Text>
          </View>
          <View style={styles.statDivider} />
          <View>
            <Text style={styles.statLabel}>Reference</Text>
            <Text style={styles.statValue}>{goal}</Text>
          </View>
          <View style={styles.unit}>
            <UnitSwitch label="Water unit" value={volumeUnit} options={[{ value: 'ml', label: 'ml' }, { value: 'floz', label: 'fl oz' }]} onChange={onVolumeUnit} />
          </View>
        </View>
        <View style={styles.track}>
          <Animated.View style={[styles.fill, { backgroundColor: theme.primary }, fill]} />
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 28,
    padding: 18,
    marginBottom: 12,
    backgroundColor: 'rgba(3,16,28,0.5)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(143,211,255,0.28)',
  },
  stats: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  unit: { marginLeft: 'auto', alignSelf: 'flex-start' },
  statLabel: {
    color: 'rgba(255,255,255,0.62)',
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
  track: { height: 8, borderRadius: 999, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.14)' },
  fill: { height: 8, borderRadius: 999 },
});

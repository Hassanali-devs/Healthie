import { useId, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { CinematicPhoto, cine, Fade, Glow } from '@/src/run/components/Cinematic';
import { PressScale } from '@/src/ui/motion';
import { useResponsive } from '@/src/ui/responsive';
import { TypedValue } from '@/src/ui/TypedValue';
import { mealStill } from './mealStills';

const BASE = '#06090A';

/** One meal as a film still: its food fills the card, its name and numbers sit on the photo, and the controls run below. */
export function MealCard({
  recipeId,
  name,
  mealType,
  kcal,
  proteinG,
  now = false,
  onOpen,
  children,
}: {
  recipeId: string;
  name: string;
  mealType: string;
  /** Null when the person hides calories. */
  kcal: number | null;
  proteinG: number;
  /** The meal to eat at this time of day. It is the one card lit in lime. */
  now?: boolean;
  onOpen: () => void;
  children?: ReactNode;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const { isPhone } = useResponsive();
  const [width, setWidth] = useState(0);
  const height = isPhone ? 264 : 320;
  const still = mealStill(recipeId);

  return (
    <View
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={[styles.card, now && styles.cardNow]}
    >
      <PressScale
        accessibilityRole="button"
        accessibilityLabel={`${mealType}: ${name}. Open recipe`}
        onPress={onOpen}
        style={{ height }}
      >
        {width > 0 ? (
          <View style={styles.photo}>
            {/* Shorter than the card, so the food stays above the words. */}
            <CinematicPhoto source={still.source} width={width} height={height - 36} aspect={still.aspect} focusY={still.focusY} />
          </View>
        ) : null}
        <Fade id={`${id}Floor`} stops={[[0, BASE, 0.5], [0.22, BASE, 0], [0.5, BASE, 0.05], [0.74, BASE, 0.82], [0.87, BASE, 1], [1, BASE, 1]]} />
        <View style={styles.top}>
          <Text style={styles.mealType}>{mealType}</Text>
          {now ? (
            <View style={styles.nowPill}>
              <Text style={styles.nowText}>Up now</Text>
            </View>
          ) : null}
        </View>
        <View style={styles.copy}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={2}>{name}</Text>
            <Chevron />
          </View>
          <Text style={styles.figures}>
            {kcal == null ? null : <Text style={styles.figure}>{kcal.toLocaleString('en-US')}</Text>}
            {kcal == null ? null : ' kcal     '}
            <Text style={styles.figure}>{Math.round(proteinG)}</Text> g protein
          </Text>
        </View>
      </PressScale>
      {now ? <Glow id={`${id}Now`} color={cine.lime} cx={0} cy={1} r={0.85} opacity={0.24} /> : null}
      {children ? <View style={styles.controls}>{children}</View> : null}
    </View>
  );
}

/** Minus, the number (tap to type it), plus. */
export function ServingStepper({
  value,
  step,
  min,
  max,
  decimals = 0,
  disabled = false,
  label,
  onChange,
}: {
  value: number;
  step: number;
  min: number;
  max: number;
  decimals?: number;
  disabled?: boolean;
  label: string;
  onChange: (value: number) => void;
}) {
  return (
    <View style={styles.stepper}>
      <StepButton sign="minus" label="Decrease servings" disabled={disabled || value <= min} onPress={() => onChange(value - step)} />
      <View style={styles.stepValue}>
        <TypedValue
          value={value}
          display={String(value)}
          decimals={decimals}
          min={min}
          max={max}
          step={decimals ? undefined : step}
          disabled={disabled}
          onCommit={onChange}
          accessibilityLabel={label}
          textStyle={styles.stepNumber}
        />
        <Text style={styles.stepUnit}>{value === 1 ? 'serving' : 'servings'}</Text>
      </View>
      <StepButton sign="plus" label="Increase servings" disabled={disabled || value >= max} onPress={() => onChange(value + step)} />
    </View>
  );
}

function StepButton({ sign, label, disabled, onPress }: { sign: 'minus' | 'plus'; label: string; disabled: boolean; onPress: () => void }) {
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      sense="select"
      onPress={onPress}
      style={styles.stepButton}
    >
      <Svg width={18} height={18} viewBox="0 0 24 24">
        <Path
          d={sign === 'plus' ? 'M12 5v14M5 12h14' : 'M5 12h14'}
          stroke={disabled ? cine.faint : cine.ink}
          strokeWidth={2.8}
          strokeLinecap="round"
          fill="none"
        />
      </Svg>
    </PressScale>
  );
}

/** Pill action on a meal card: lime for the main one, dark for the rest. */
export function MealAction({
  label,
  accessibilityLabel,
  primary = false,
  grow = false,
  disabled = false,
  onPress,
}: {
  label: string;
  accessibilityLabel?: string;
  primary?: boolean;
  grow?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      sense={primary ? 'commit' : 'tap'}
      onPress={onPress}
      style={[styles.action, primary && styles.actionPrimary, grow && styles.grow, disabled && styles.off]}
    >
      <Text style={[styles.actionText, primary && styles.actionTextPrimary]}>{label}</Text>
    </PressScale>
  );
}

function Chevron() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" style={styles.chevron}>
      <Path d="m9 5 7 7-7 7" stroke={cine.soft} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 18,
    borderRadius: 30,
    overflow: 'hidden',
    backgroundColor: BASE,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  cardNow: { borderWidth: 2, borderColor: cine.lime, boxShadow: `0 0 26px ${cine.lime}55` },
  photo: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 36, overflow: 'hidden' },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 18, paddingTop: 16 },
  mealType: { color: cine.lime, fontSize: 16, fontWeight: '900', textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 8 },
  nowPill: { height: 28, paddingHorizontal: 12, borderRadius: 14, backgroundColor: cine.lime, justifyContent: 'center' },
  nowText: { color: '#050708', fontSize: 13, fontWeight: '900' },
  copy: { marginTop: 'auto', paddingHorizontal: 18, paddingBottom: 14 },
  nameRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  name: { flexShrink: 1, color: cine.ink, fontSize: 30, lineHeight: 37, fontWeight: '900', fontStyle: 'italic', letterSpacing: -1, paddingRight: 4 },
  chevron: { marginBottom: 8 },
  figures: { color: cine.soft, fontSize: 14, fontWeight: '600', marginTop: 3 },
  figure: { color: cine.ink, fontSize: 17, fontWeight: '900', fontVariant: ['tabular-nums'] },
  controls: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingBottom: 14 },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  stepButton: { width: 44, height: 48, alignItems: 'center', justifyContent: 'center' },
  stepValue: { alignItems: 'center', minWidth: 56 },
  stepNumber: { color: cine.ink, fontSize: 18, lineHeight: 21, fontWeight: '900', fontVariant: ['tabular-nums'] },
  stepUnit: { color: cine.soft, fontSize: 11, lineHeight: 13, fontWeight: '600' },
  action: {
    height: 48,
    paddingHorizontal: 18,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  actionPrimary: { backgroundColor: cine.lime },
  grow: { flexGrow: 1 },
  off: { opacity: 0.45 },
  actionText: { color: cine.ink, fontSize: 15, fontWeight: '800' },
  actionTextPrimary: { color: '#050708', fontWeight: '900' },
});

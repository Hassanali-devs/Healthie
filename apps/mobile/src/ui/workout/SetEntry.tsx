import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { sense } from '../../sense';
import { useStageMetrics } from '../cinematic/metrics';
import { PressScale } from '../motion';
import { useTheme } from '../theme';
import { Glyph } from './Glyph';
import type { Units } from './session';

type SetEntryProps = {
  weight: string;
  reps: string;
  onWeight: (value: string) => void;
  onReps: (value: string) => void;
  unit: Units;
  measure: 'reps' | 'seconds';
  /** The planned range, printed beside the effort label. */
  target?: string;
  onFocus?: () => void;
  /** Bodyweight moves log effort only. */
  showWeight?: boolean;
};

/** Weight and effort as two headline numerals on a dark stage; steppers snap to plate-sized jumps. */
export function SetEntry({ weight, reps, onWeight, onReps, unit, measure, target, onFocus, showWeight = true }: SetEntryProps) {
  const seconds = measure === 'seconds';
  return (
    <View style={styles.row}>
      {showWeight ? (
      <Dial
        label="Weight"
        tag={unit === 'imperial' ? 'lb' : 'kg'}
        accessibilityLabel={unit === 'imperial' ? 'Pounds' : 'Kilograms'}
        noun="weight"
        value={weight}
        onChange={onWeight}
        keyboardType="decimal-pad"
        step={unit === 'imperial' ? 5 : 2.5}
        max={unit === 'imperial' ? 2000 : 1000}
        onFocus={onFocus}
      />
      ) : null}
      <Dial
        label={seconds ? 'Seconds' : 'Reps'}
        tag={target}
        accessibilityLabel={seconds ? 'Seconds' : 'Reps'}
        noun={seconds ? 'seconds' : 'reps'}
        value={reps}
        onChange={onReps}
        keyboardType="number-pad"
        step={seconds ? 5 : 1}
        max={300}
        onFocus={onFocus}
      />
    </View>
  );
}

type DialProps = {
  label: string;
  tag?: string;
  accessibilityLabel: string;
  noun: string;
  value: string;
  onChange: (value: string) => void;
  keyboardType: 'decimal-pad' | 'number-pad';
  step: number;
  max: number;
  onFocus?: () => void;
};

function Dial({ label, tag, accessibilityLabel, noun, value, onChange, keyboardType, step, max, onFocus }: DialProps) {
  const theme = useTheme();
  const { compact } = useStageMetrics();
  const [focused, setFocused] = useState(false);
  const latest = useRef(value);
  const repeat = useRef<ReturnType<typeof setInterval> | null>(null);
  const lit = useSharedValue(value ? 1 : 0);
  const glow = useSharedValue(0);

  useEffect(() => {
    latest.current = value;
  }, [value]);

  useEffect(() => {
    lit.value = withTiming(focused || value ? 1 : 0, { duration: 220 });
    glow.value = withTiming(focused ? 1 : 0, { duration: 220 });
  }, [focused, value, lit, glow]);

  useEffect(
    () => () => {
      if (repeat.current) clearInterval(repeat.current);
    },
    [],
  );

  const frame = useAnimatedStyle(() => ({
    borderColor: interpolateColor(glow.value, [0, 1], ['rgba(255,255,255,0.1)', theme.primary]),
  }));
  const rule = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(lit.value, [0, 1], ['rgba(255,255,255,0.16)', theme.primary]),
  }));

  function nudge(direction: 1 | -1) {
    const parsed = Number(latest.current);
    const base = latest.current.trim() && Number.isFinite(parsed) ? parsed : 0;
    const snapped = direction === 1 ? Math.floor(base / step + 1e-9) * step + step : Math.ceil(base / step - 1e-9) * step - step;
    const next = String(Number(Math.min(max, Math.max(0, snapped)).toFixed(2)));
    latest.current = next;
    void sense.play('tick');
    onChange(next);
  }

  function startRepeat(direction: 1 | -1) {
    stopRepeat();
    repeat.current = setInterval(() => nudge(direction), 90);
  }

  function stopRepeat() {
    if (repeat.current) clearInterval(repeat.current);
    repeat.current = null;
  }

  const size = numeralSize(value, compact);

  return (
    <Animated.View style={[styles.panel, compact ? styles.panelCompact : null, frame]}>
      <View style={styles.head}>
        <Text style={styles.label}>{label}</Text>
        {tag ? <Text style={[styles.tag, { color: theme.primary }]}>{tag}</Text> : null}
      </View>
      <TextInput
        value={value}
        onChangeText={onChange}
        accessibilityLabel={accessibilityLabel}
        keyboardType={keyboardType}
        placeholder="—"
        placeholderTextColor="rgba(255,255,255,0.24)"
        selectionColor={theme.primary}
        cursorColor={theme.primary}
        selectTextOnFocus
        onFocus={() => {
          setFocused(true);
          onFocus?.();
        }}
        onBlur={() => setFocused(false)}
        style={[
          styles.input,
          // Long values shrink the numeral inside a fixed box, so typing never shifts the layout.
          { fontSize: size, height: Math.round(baseSize(compact) * 1.22), letterSpacing: -size * 0.03 },
          Platform.OS === 'web' ? styles.webInput : null,
        ]}
      />
      <View style={styles.foot}>
        <Stepper glyph="minus" label={`Less ${noun}`} compact={compact} onPress={() => nudge(-1)} onLongPress={() => startRepeat(-1)} onPressOut={stopRepeat} />
        <Animated.View style={[styles.rule, rule]} />
        <Stepper glyph="plus" label={`More ${noun}`} compact={compact} onPress={() => nudge(1)} onLongPress={() => startRepeat(1)} onPressOut={stopRepeat} />
      </View>
    </Animated.View>
  );
}

function baseSize(compact: boolean): number {
  return compact ? 44 : 52;
}

function numeralSize(value: string, compact: boolean): number {
  const base = baseSize(compact);
  const length = value.length;
  if (length <= 2) return base;
  if (length === 3) return base - 4;
  if (length === 4) return base - 10;
  return base - 16;
}

type StepperProps = { glyph: 'plus' | 'minus'; label: string; compact: boolean; onPress: () => void; onLongPress: () => void; onPressOut: () => void };

function Stepper({ glyph, label, compact, onPress, onLongPress, onPressOut }: StepperProps) {
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={label}
      sense="none"
      onPress={onPress}
      onLongPress={onLongPress}
      onPressOut={onPressOut}
      delayLongPress={350}
      hitSlop={compact ? 8 : 6}
      scaleTo={0.88}
      style={[styles.stepper, compact ? styles.stepperCompact : null]}
    >
      <Glyph name={glyph} color="#FFFFFF" size={16} />
    </PressScale>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  panel: {
    flex: 1,
    minWidth: 0,
    borderRadius: 28,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(12,12,12,0.82)',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  panelCompact: { paddingVertical: 10 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  label: { color: 'rgba(255,255,255,0.56)', fontSize: 11, fontWeight: '800', letterSpacing: 1.4, textTransform: 'uppercase' },
  tag: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase' },
  input: {
    color: '#FFFFFF',
    fontWeight: '800',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
    paddingVertical: 0,
    paddingHorizontal: 0,
    marginTop: 4,
    includeFontPadding: false,
  },
  webInput: { outlineWidth: 0 },
  foot: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  rule: { flex: 1, height: 2, borderRadius: 1, marginHorizontal: 10 },
  stepper: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  stepperCompact: { width: 34, height: 34, borderRadius: 17 },
});

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { sense } from '../../sense';
import { PressScale } from '../motion';
import { useTheme } from '../theme';
import { useStageMetrics } from './metrics';

const RULER_HEIGHT = 58;
const EDGE = 64;
const web = Platform.OS === 'web';

type DialProps = {
  /** `null` means "not set": the dial shows `placeholder` as a ghost and saves nothing until touched. */
  value: number | null;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  placeholder: number;
  label: string;
  unit?: string;
  format?: (value: number) => string;
  tickLabel?: (value: number) => string;
  /** Pixels per step on the ruler. */
  spacing?: number;
  tickEvery?: number;
  majorEvery?: number;
  labelEvery?: number;
  onClear?: () => void;
  clearLabel?: string;
  quick?: { label: string; value: number }[];
};

/** Big-numeral picker: a draggable ruler for the coarse move, steppers for the last nudge. */
export function NumberDial({
  value,
  onChange,
  min,
  max,
  step = 1,
  placeholder,
  label,
  unit,
  format,
  tickLabel,
  spacing = 12,
  tickEvery = step,
  majorEvery = step * 5,
  labelEvery = step * 10,
  onClear,
  clearLabel = 'Clear',
  quick,
}: DialProps) {
  const theme = useTheme();
  const { numeralSize } = useStageMetrics();
  const fadeId = useId().replace(/[^a-zA-Z0-9]/g, '');
  const scroller = useRef<ScrollViewInstance>(null);
  const [width, setWidth] = useState(0);
  const decimals = step < 1 ? Math.min(3, (String(step).split('.')[1] ?? '').length) : 0;
  const count = Math.round((max - min) / step) + 1;
  const clampIndex = (index: number) => Math.min(count - 1, Math.max(0, index));
  const toIndex = (next: number) => clampIndex(Math.round((next - min) / step));
  const toValue = (index: number) => Number((min + clampIndex(index) * step).toFixed(decimals));
  const shown = value ?? placeholder;
  const display = format ? format(shown) : shown.toFixed(decimals);
  const pad = Math.max(0, width / 2 - spacing / 2);

  const settled = useRef(toIndex(shown));
  const latest = useRef(value);
  const ready = useRef(false);
  const quietUntil = useRef(0);
  const interacting = useRef(false);
  const hovering = useRef(false);
  const releaseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const snapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const repeatTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    latest.current = value;
  }, [value]);

  function scrollToIndex(index: number, animated: boolean) {
    quietUntil.current = Date.now() + (animated ? 520 : 180);
    scroller.current?.scrollTo({ x: index * spacing, animated });
  }

  useEffect(() => {
    const target = toIndex(shown);
    if (!ready.current || target === settled.current) return;
    settled.current = target;
    scrollToIndex(target, true);
  }, [shown, min, step, count, spacing]);

  useEffect(
    () => () => {
      for (const timer of [releaseTimer.current, snapTimer.current]) if (timer) clearTimeout(timer);
      if (repeatTimer.current) clearInterval(repeatTimer.current);
    },
    [],
  );

  function onScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    if (Date.now() < quietUntil.current || !(interacting.current || hovering.current)) return;
    const index = clampIndex(Math.round(event.nativeEvent.contentOffset.x / spacing));
    if (web) {
      if (releaseTimer.current) release(320);
      if (snapTimer.current) clearTimeout(snapTimer.current);
      snapTimer.current = setTimeout(() => scrollToIndex(settled.current, true), 160);
    }
    // Web can't tell a late programmatic scroll from a gesture, so landing on the current tick never activates it.
    if (index === settled.current && (web || latest.current !== null)) return;
    settled.current = index;
    latest.current = toValue(index);
    void sense.play('tick');
    onChange(toValue(index));
  }

  function hold() {
    if (releaseTimer.current) clearTimeout(releaseTimer.current);
    releaseTimer.current = null;
    quietUntil.current = 0;
    interacting.current = true;
  }

  function release(delay: number) {
    if (releaseTimer.current) clearTimeout(releaseTimer.current);
    releaseTimer.current = setTimeout(() => {
      releaseTimer.current = null;
      interacting.current = false;
    }, delay);
  }

  function nudge(direction: 1 | -1) {
    const current = latest.current;
    const next = current === null ? toValue(toIndex(placeholder)) : toValue(toIndex(current) + direction);
    latest.current = next;
    void sense.play('tick');
    onChange(next);
  }

  function startRepeat(direction: 1 | -1) {
    stopRepeat();
    repeatTimer.current = setInterval(() => nudge(direction), 70);
  }

  function stopRepeat() {
    if (repeatTimer.current) clearInterval(repeatTimer.current);
    repeatTimer.current = null;
  }

  const ruler = useMemo(() => {
    if (!width) return null;
    const every = Math.max(1, Math.round(tickEvery / step));
    const major = Math.max(1, Math.round(majorEvery / step));
    const labelled = Math.max(1, Math.round(labelEvery / step));
    const base = Math.round(min / step);
    const marks: ReactNode[] = [];
    for (let index = 0; index < count; index += 1) {
      const absolute = base + index;
      if (absolute % every !== 0) continue;
      const isMajor = absolute % major === 0;
      const x = pad + index * spacing + spacing / 2;
      marks.push(
        <View
          key={`t${index}`}
          style={[
            styles.tick,
            isMajor ? styles.tickMajor : null,
            { left: x - (isMajor ? 1 : 0.5) },
          ]}
        />,
      );
      if (absolute % labelled === 0) {
        const tickValue = Number((min + index * step).toFixed(decimals));
        marks.push(
          <Text key={`l${index}`} style={[styles.tickLabel, { left: x - 32 }]}>
            {tickLabel ? tickLabel(tickValue) : String(tickValue)}
          </Text>,
        );
      }
    }
    return marks;
  }, [width, pad, count, spacing, min, step, decimals, tickEvery, majorEvery, labelEvery, tickLabel]);

  const unset = value === null;
  // Web has no drag callbacks: wheel scrolls come from a hovering pointer, touch pans from a pressed one.
  const webGesture = web
    ? {
        onPointerEnter: () => {
          hovering.current = true;
        },
        onPointerLeave: () => {
          hovering.current = false;
        },
        onPointerDown: hold,
        onPointerUp: () => release(320),
        onPointerCancel: () => release(900),
      }
    : null;

  return (
    <View style={styles.wrap}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={unset ? undefined : shown}
        aria-valuetext={unset ? 'Not set' : `${display}${unit ? ` ${unit}` : ''}`}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) => nudge(event.nativeEvent.actionName === 'increment' ? 1 : -1)}
        style={styles.readout}
      >
        <Stepper glyph="minus" onPress={() => nudge(-1)} onLongPress={() => startRepeat(-1)} onPressOut={stopRepeat} />
        <View style={styles.numberBox}>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.5}
            style={[
              styles.number,
              { fontSize: numeralSize, lineHeight: Math.round(numeralSize * 1.08), letterSpacing: -numeralSize * 0.04 },
              { color: unset ? 'rgba(255,255,255,0.28)' : '#FFFFFF' },
            ]}
          >
            {display}
            {unit ? <Text style={[styles.unit, { fontSize: Math.round(numeralSize * 0.26), color: unset ? 'rgba(255,255,255,0.28)' : theme.primary }]}> {unit}</Text> : null}
          </Text>
          <Text style={styles.state}>{unset ? 'Not set — drag the ruler or tap +' : ' '}</Text>
        </View>
        <Stepper glyph="plus" onPress={() => nudge(1)} onLongPress={() => startRepeat(1)} onPressOut={stopRepeat} />
      </View>

      <View
        onLayout={(event) => setWidth(Math.round(event.nativeEvent.layout.width))}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={styles.rulerWrap}
      >
        {width ? (
          <ScrollView
            ref={scroller}
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={spacing}
            decelerationRate="fast"
            scrollEventThrottle={16}
            onScroll={onScroll}
            onScrollBeginDrag={hold}
            onScrollEndDrag={() => release(140)}
            onMomentumScrollBegin={hold}
            onMomentumScrollEnd={() => release(0)}
            {...webGesture}
            onContentSizeChange={() => {
              ready.current = true;
              scrollToIndex(settled.current, false);
            }}
          >
            <View style={{ width: pad * 2 + count * spacing, height: RULER_HEIGHT }}>{ruler}</View>
          </ScrollView>
        ) : null}
        {width ? (
          <Svg pointerEvents="none" width={width} height={RULER_HEIGHT} style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id={`${fadeId}l`} x1="0" y1="0" x2="1" y2="0">
                <Stop offset={0} stopColor="#000000" stopOpacity={0.95} />
                <Stop offset={1} stopColor="#000000" stopOpacity={0} />
              </LinearGradient>
              <LinearGradient id={`${fadeId}r`} x1="0" y1="0" x2="1" y2="0">
                <Stop offset={0} stopColor="#000000" stopOpacity={0} />
                <Stop offset={1} stopColor="#000000" stopOpacity={0.95} />
              </LinearGradient>
            </Defs>
            <Rect x={0} y={0} width={EDGE} height={RULER_HEIGHT} fill={`url(#${fadeId}l)`} />
            <Rect x={width - EDGE} y={0} width={EDGE} height={RULER_HEIGHT} fill={`url(#${fadeId}r)`} />
          </Svg>
        ) : null}
        <View pointerEvents="none" style={[styles.needle, { left: width / 2 - 1.5, backgroundColor: theme.primary }]} />
      </View>

      {quick?.length || (onClear && !unset) ? (
        <View style={styles.chips}>
          {quick?.map((option) => {
            const on = !unset && Math.abs(option.value - shown) < step / 2;
            return (
              <PressScale
                key={option.label}
                accessibilityRole="button"
                accessibilityLabel={option.label}
                accessibilityState={{ selected: on }}
                sense="select"
                onPress={() => onChange(option.value)}
                style={[styles.chip, on ? { backgroundColor: theme.primary, borderColor: theme.primary } : null]}
              >
                <Text style={[styles.chipText, on ? { color: theme.onPrimary } : null]}>{option.label}</Text>
              </PressScale>
            );
          })}
          {onClear && !unset ? (
            <PressScale accessibilityRole="button" accessibilityLabel={clearLabel} sense="select" onPress={onClear} style={[styles.chip, styles.clear]}>
              <Text style={styles.chipText}>{clearLabel}</Text>
            </PressScale>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function Stepper({ glyph, onPress, onLongPress, onPressOut }: { glyph: 'plus' | 'minus'; onPress: () => void; onLongPress: () => void; onPressOut: () => void }) {
  return (
    <PressScale sense="none" onPress={onPress} onLongPress={onLongPress} onPressOut={onPressOut} delayLongPress={350} hitSlop={8} scaleTo={0.9} style={styles.stepper}>
      <Svg width={20} height={20} viewBox="0 0 24 24">
        <Path d={glyph === 'plus' ? 'M12 5v14M5 12h14' : 'M5 12h14'} stroke="#FFFFFF" strokeWidth={2.4} strokeLinecap="round" />
      </Svg>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 4 },
  readout: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  numberBox: { flex: 1, alignItems: 'center', minWidth: 0 },
  number: { fontWeight: '800', fontVariant: ['tabular-nums'], textAlign: 'center' },
  unit: { fontWeight: '800', letterSpacing: 0 },
  state: { color: 'rgba(255,255,255,0.5)', fontSize: 12.5, fontWeight: '600', marginTop: 2 },
  stepper: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  rulerWrap: { height: RULER_HEIGHT, marginTop: 14, overflow: 'hidden' },
  tick: { position: 'absolute', top: 6, width: 1, height: 12, backgroundColor: 'rgba(255,255,255,0.3)' },
  tickMajor: { width: 2, height: 22, backgroundColor: 'rgba(255,255,255,0.68)' },
  tickLabel: { position: 'absolute', top: 34, width: 64, textAlign: 'center', color: 'rgba(255,255,255,0.5)', fontSize: 11, fontWeight: '700', fontVariant: ['tabular-nums'] },
  needle: { position: 'absolute', top: 0, width: 3, height: 30, borderRadius: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 14 },
  chip: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  clear: { backgroundColor: 'transparent' },
  chipText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
});

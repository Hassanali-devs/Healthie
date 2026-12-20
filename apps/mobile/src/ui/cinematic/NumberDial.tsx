import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  InputAccessoryView,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { sense } from '../../sense';
import { PressScale } from '../motion';
import { useTheme } from '../theme';
import { useStageMetrics } from './metrics';
import { decimalsForStep, parseTyped, seedTyped, snapTyped, type TypedKind } from './typedNumber';

const RULER_HEIGHT = 58;
const EDGE = 64;
/** Both steppers plus the gaps beside them. */
const STEPPERS = 128;
const CARD = '#0E1314';
const CARD_NUMERAL = 46;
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
  /** How a typed value should be read. Clock is minutes; feetInches is total inches. */
  typed?: TypedKind;
  /** Pixels per step on the ruler. */
  spacing?: number;
  tickEvery?: number;
  majorEvery?: number;
  labelEvery?: number;
  onClear?: () => void;
  clearLabel?: string;
  /** Put the clear control on the line under the number, so the ruler never moves mid-drag. */
  clearInline?: boolean;
  quick?: { label: string; value: number }[];
  /** Everyday logging: a smaller number in a card, instead of the full-size intake dial. */
  card?: { title: string; /** Replaces the unit beside the number, e.g. a kg/lb switch. */ unitSwitch?: ReactNode };
};

/** Big-numeral picker: type the number, drag the ruler, or nudge with the steppers. */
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
  typed = 'number',
  spacing = 12,
  tickEvery = step,
  majorEvery = step * 5,
  labelEvery = step * 10,
  onClear,
  clearLabel = 'Clear',
  clearInline = false,
  quick,
  card,
}: DialProps) {
  const theme = useTheme();
  const { numeralSize: stageNumeral } = useStageMetrics();
  const largest = card ? CARD_NUMERAL : stageNumeral;
  const fade = card ? CARD : '#000000';
  const fadeId = useId().replace(/[^a-zA-Z0-9]/g, '');
  const accessoryId = useId().replace(/[^a-zA-Z0-9]/g, '');
  const scroller = useRef<ScrollViewInstance>(null);
  const [width, setWidth] = useState(0);
  const [draft, setDraft] = useState<string | null>(null);
  const decimals = decimalsForStep(step);
  const count = Math.round((max - min) / step) + 1;
  const clampIndex = (index: number) => Math.min(count - 1, Math.max(0, index));
  const toIndex = (next: number) => clampIndex(Math.round((next - min) / step));
  const toValue = (index: number) => Number((min + clampIndex(index) * step).toFixed(decimals));
  const shown = value ?? placeholder;
  const display = format ? format(shown) : shown.toFixed(decimals);
  const pad = Math.max(0, width / 2 - spacing / 2);
  const editing = draft !== null;
  const face = editing ? draft : display;
  // Web has no adjustsFontSizeToFit, so fit the numeral to the gap between the steppers here. Widths are in ems.
  const ems = [...face].reduce((sum, char) => sum + (/\d/.test(char) ? 0.6 : 0.3), 0) + (unit && !card?.unitSwitch ? (unit.length + 1) * (card ? 0.22 : 0.17) : 0);
  const numeralSize = width ? Math.min(largest, Math.floor((width - STEPPERS) / Math.max(ems, 1))) : largest;
  const keyboardType = typed === 'number' ? (decimals > 0 ? 'decimal-pad' : 'number-pad') : 'numbers-and-punctuation';

  const settled = useRef(toIndex(shown));
  const latest = useRef(value);
  const draftRef = useRef(draft);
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

  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  function scrollToIndex(index: number, animated: boolean) {
    quietUntil.current = Date.now() + (animated ? 520 : 180);
    scroller.current?.scrollTo({ x: index * spacing, animated });
  }

  useEffect(() => {
    // Hold the ruler still while the number is being typed, then catch up on blur.
    if (draft !== null) return;
    const target = toIndex(shown);
    if (!ready.current || target === settled.current) return;
    settled.current = target;
    scrollToIndex(target, true);
  }, [shown, draft, min, step, count, spacing]);

  useEffect(
    () => () => {
      for (const timer of [releaseTimer.current, snapTimer.current]) if (timer) clearTimeout(timer);
      if (repeatTimer.current) clearInterval(repeatTimer.current);
    },
    [],
  );

  function applyValue(next: number) {
    latest.current = next;
    onChange(next);
  }

  function commitDraft(text: string | null) {
    const raw = text ?? draftRef.current;
    setDraft(null);
    draftRef.current = null;
    if (raw == null) return;
    if (!raw.trim()) return;
    const parsed = parseTyped(raw, typed);
    if (parsed == null) return;
    const next = snapTyped(parsed, min, max, step);
    if (latest.current === next) return;
    void sense.play('tick');
    applyValue(next);
  }

  function startEdit() {
    const seed = value === null ? '' : seedTyped(shown, typed, decimals, format);
    draftRef.current = seed;
    setDraft(seed);
  }

  function onTyped(text: string) {
    draftRef.current = text;
    setDraft(text);
    const parsed = parseTyped(text, typed);
    if (parsed == null || parsed < min || parsed > max) return;
    // A lone hour is still being typed toward 22:00, so wait until the time is clearer.
    if (typed === 'clock' && !text.includes(':') && text.replace(/\D/g, '').length < 3) return;
    if (latest.current === parsed) return;
    applyValue(parsed);
  }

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
    if (draftRef.current !== null) {
      commitDraft(draftRef.current);
      Keyboard.dismiss();
    }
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
    if (draftRef.current !== null) commitDraft(draftRef.current);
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

  const numeralStyle = [
    styles.number,
    { fontSize: numeralSize, lineHeight: Math.round(numeralSize * 1.08), letterSpacing: -numeralSize * 0.04 },
    { color: unset && !editing ? 'rgba(255,255,255,0.28)' : '#FFFFFF' },
  ];

  return (
    <View style={card ? styles.card : styles.wrap}>
      {card ? (
        <View style={styles.cardHead}>
          <Text numberOfLines={1} style={styles.cardTitle}>
            {card.title}
          </Text>
          {card.unitSwitch}
        </View>
      ) : null}
      <View style={styles.readout}>
        <Stepper
          glyph="minus"
          label={`Decrease ${label}`}
          onPress={() => nudge(-1)}
          onLongPress={() => startRepeat(-1)}
          onPressOut={stopRepeat}
          small={!!card}
        />
        <View style={styles.numberBox}>
          <View style={styles.numberRow}>
            <TextInput
              value={editing ? draft : unset ? '' : typed === 'number' && format ? format(shown) : seedTyped(shown, typed, decimals, format)}
              placeholder={unset && !editing ? display : undefined}
              placeholderTextColor="rgba(255,255,255,0.28)"
              onChangeText={onTyped}
              onFocus={startEdit}
              onBlur={() => commitDraft(draftRef.current)}
              onSubmitEditing={() => {
                commitDraft(draftRef.current);
                Keyboard.dismiss();
              }}
              keyboardType={keyboardType}
              returnKeyType="done"
              selectTextOnFocus
              accessibilityLabel={label}
              accessibilityHint="Type a value, or use plus and minus"
              aria-valuemin={min}
              aria-valuemax={max}
              aria-valuenow={unset ? undefined : shown}
              aria-valuetext={unset ? 'Not set' : `${display}${unit ? ` ${unit}` : ''}`}
              accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
              onAccessibilityAction={(event) => nudge(event.nativeEvent.actionName === 'increment' ? 1 : -1)}
              selectionColor={theme.primary}
              cursorColor={theme.primary}
              inputAccessoryViewID={Platform.OS === 'ios' ? accessoryId : undefined}
              style={[numeralStyle, styles.input, web ? styles.webInput : null]}
            />
            {unit && !card?.unitSwitch ? (
              <Text
                style={[
                  styles.unit,
                  card ? styles.cardUnit : { fontSize: Math.round(numeralSize * 0.26), color: unset && !editing ? 'rgba(255,255,255,0.28)' : theme.primary },
                ]}
              >
                {' '}
                {unit}
              </Text>
            ) : null}
          </View>
          {onClear && clearInline && !unset ? (
            <PressScale accessibilityRole="button" accessibilityLabel={clearLabel} sense="select" onPress={onClear} hitSlop={{ top: 8, bottom: 10, left: 24, right: 24 }}>
              <Text style={[styles.state, styles.stateAction]}>{clearLabel}</Text>
            </PressScale>
          ) : (
            <Text style={styles.state}>
              {editing ? 'Type, then tap Done' : unset ? (card ? 'Type, drag, or tap + to set' : 'Not set — type, drag the ruler, or tap +') : 'Tap the number to type'}
            </Text>
          )}
        </View>
        <Stepper
          glyph="plus"
          label={`Increase ${label}`}
          onPress={() => nudge(1)}
          onLongPress={() => startRepeat(1)}
          onPressOut={stopRepeat}
          small={!!card}
        />
      </View>

      <View
        onLayout={(event) => setWidth(Math.round(event.nativeEvent.layout.width))}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.rulerWrap, card ? styles.cardRuler : null]}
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
                <Stop offset={0} stopColor={fade} stopOpacity={0.95} />
                <Stop offset={1} stopColor={fade} stopOpacity={0} />
              </LinearGradient>
              <LinearGradient id={`${fadeId}r`} x1="0" y1="0" x2="1" y2="0">
                <Stop offset={0} stopColor={fade} stopOpacity={0} />
                <Stop offset={1} stopColor={fade} stopOpacity={0.95} />
              </LinearGradient>
            </Defs>
            <Rect x={0} y={0} width={EDGE} height={RULER_HEIGHT} fill={`url(#${fadeId}l)`} />
            <Rect x={width - EDGE} y={0} width={EDGE} height={RULER_HEIGHT} fill={`url(#${fadeId}r)`} />
          </Svg>
        ) : null}
        <View pointerEvents="none" style={[styles.needle, { left: width / 2 - 1.5, backgroundColor: theme.primary }]} />
      </View>

      {quick?.length || (onClear && !clearInline && !unset) ? (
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
                onPress={() => {
                  if (draftRef.current !== null) {
                    setDraft(null);
                    draftRef.current = null;
                    Keyboard.dismiss();
                  }
                  onChange(option.value);
                }}
                style={[styles.chip, on ? { backgroundColor: theme.primary, borderColor: theme.primary } : null]}
              >
                <Text style={[styles.chipText, on ? { color: theme.onPrimary } : null]}>{option.label}</Text>
              </PressScale>
            );
          })}
          {onClear && !clearInline && !unset ? (
            <PressScale accessibilityRole="button" accessibilityLabel={clearLabel} sense="select" onPress={onClear} style={[styles.chip, styles.clear]}>
              <Text style={styles.chipText}>{clearLabel}</Text>
            </PressScale>
          ) : null}
        </View>
      ) : null}

      {Platform.OS === 'ios' ? (
        <InputAccessoryView nativeID={accessoryId}>
          <View style={styles.accessory}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Done"
              onPress={() => {
                commitDraft(draftRef.current);
                Keyboard.dismiss();
              }}
              hitSlop={8}
            >
              <Text style={[styles.accessoryText, { color: theme.primary }]}>Done</Text>
            </Pressable>
          </View>
        </InputAccessoryView>
      ) : null}
    </View>
  );
}

function Stepper({
  glyph,
  label,
  onPress,
  onLongPress,
  onPressOut,
  small,
}: {
  small?: boolean;
  glyph: 'plus' | 'minus';
  label: string;
  onPress: () => void;
  onLongPress: () => void;
  onPressOut: () => void;
}) {
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={label}
      sense="none"
      onPress={onPress}
      onLongPress={onLongPress}
      onPressOut={onPressOut}
      delayLongPress={350}
      hitSlop={8}
      scaleTo={0.9}
      style={[styles.stepper, small ? styles.cardStepper : null]}
    >
      <Svg width={small ? 17 : 20} height={small ? 17 : 20} viewBox="0 0 24 24">
        <Path d={glyph === 'plus' ? 'M12 5v14M5 12h14' : 'M5 12h14'} stroke="#FFFFFF" strokeWidth={2.4} strokeLinecap="round" />
      </Svg>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 4 },
  card: { borderRadius: 24, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 6, backgroundColor: CARD, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.12)' },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 28, marginBottom: 6 },
  cardTitle: { color: 'rgba(255,255,255,0.72)', fontSize: 14, fontWeight: '700', flexShrink: 1 },
  cardUnit: { fontSize: 15, fontWeight: '700', color: 'rgba(255,255,255,0.5)' },
  cardRuler: { marginTop: 8 },
  cardStepper: { width: 42, height: 42, borderRadius: 21 },
  readout: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  numberBox: { flex: 1, alignItems: 'center', minWidth: 0 },
  numberRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', width: '100%' },
  number: { fontWeight: '800', fontVariant: ['tabular-nums'], textAlign: 'center' },
  input: { flexGrow: 1, flexShrink: 1, minWidth: 72, paddingVertical: 0, paddingHorizontal: 0, margin: 0 },
  webInput: { outlineStyle: 'none' } as never,
  unit: { fontWeight: '800', letterSpacing: 0 },
  state: { color: 'rgba(255,255,255,0.5)', fontSize: 12.5, fontWeight: '600', marginTop: 2 },
  stateAction: { color: 'rgba(255,255,255,0.8)', textDecorationLine: 'underline' },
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
  accessory: {
    alignItems: 'flex-end',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#12181A',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },
  accessoryText: { fontSize: 17, fontWeight: '800' },
});

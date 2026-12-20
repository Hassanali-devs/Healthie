import { motion } from '@flex/design-tokens';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { LivingPhoto } from '../media';
import { PressScale, StaggerItem, settleIn } from '../motion';
import { stillSource, type AthleteSex, type StillKey } from '../photos';
import { useTheme } from '../theme';
import { useStageMetrics } from './metrics';

type Glyph = (color: string) => ReactNode;

export type ChoiceOption<T extends string> = { value: T; label: string; detail?: string; glyph?: Glyph };
export type PhotoListOption<T extends string> = ChoiceOption<T> & { photo?: StillKey };

/** Solid row surface; the photo fades into this exact colour. */
const ROW_SURFACE = '#141414';
const ROW_PHOTO_WIDTH = 138;

/** Choices hold back until the headline has landed, then rise in one after another. */
const CHOICE_DELAY = 240;

/** 0 → 1 as an option is chosen; drives every lit treatment on it. */
function useLit(on: boolean): SharedValue<number> {
  const lit = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    lit.value = withTiming(on ? 1 : 0, { duration: 340, easing: settleIn });
  }, [on, lit]);
  return lit;
}

/**
 * Soft settle on toggle. Keep scale ≤ 1 — iOS rasterizes text/bitmaps when scale > 1,
 * which reads as a brief pixelate before the spring lands.
 */
function usePop(on: boolean): SharedValue<number> {
  const pop = useSharedValue(1);
  const mounted = useRef(false);
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    pop.value = on
      ? withSequence(withTiming(0.92, { duration: 90 }), withSpring(1, motion.spring))
      : withSequence(withTiming(0.94, { duration: 80 }), withSpring(1, motion.spring));
  }, [on, pop]);
  return pop;
}

function Tick({ on, square }: { on: boolean; square?: boolean }) {
  const theme = useTheme();
  const pop = usePop(on);
  const scale = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return (
    <Animated.View
      style={[
        styles.tickBox,
        square ? styles.tickSquare : null,
        on ? [{ backgroundColor: theme.primary, borderColor: theme.primary }, styles.tickGlow] : styles.tickIdle,
        scale,
      ]}
    >
      {on ? (
        <Svg width={14} height={14} viewBox="0 0 24 24">
          <Path d="m5 12.5 4.5 4.5L19 7" stroke={theme.onPrimary} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </Svg>
      ) : null}
    </Animated.View>
  );
}

/** Editorial list: each option is a big line of type that lights up when chosen. */
export function MarqueeChoice<T extends string>({
  options,
  value,
  onChange,
  multiple,
  label,
}: {
  options: ChoiceOption<T>[];
  value: T | T[] | null;
  onChange: (value: T) => void;
  multiple?: boolean;
  label: string;
}) {
  const isOn = (option: T) => (Array.isArray(value) ? value.includes(option) : value === option);
  return (
    <View accessibilityRole={multiple ? undefined : 'radiogroup'} accessibilityLabel={label} style={styles.marquee}>
      {options.map((option, index) => (
        <StaggerItem key={option.value} index={index} delay={CHOICE_DELAY}>
          <MarqueeRow index={index} option={option} on={isOn(option.value)} multiple={!!multiple} onPress={() => onChange(option.value)} />
        </StaggerItem>
      ))}
    </View>
  );
}

function MarqueeRow<T extends string>({ index, option, on, multiple, onPress }: { index: number; option: ChoiceOption<T>; on: boolean; multiple: boolean; onPress: () => void }) {
  const theme = useTheme();
  const { labelSize } = useStageMetrics();
  const lit = useLit(on);

  const ink = useAnimatedStyle(() => ({
    color: interpolateColor(lit.value, [0, 1], ['rgba(255,255,255,0.46)', '#FFFFFF']),
    transform: [{ translateX: lit.value * 4 }],
  }));
  const bar = useAnimatedStyle(() => ({ opacity: lit.value, transform: [{ scaleY: 0.3 + lit.value * 0.7 }] }));

  return (
    <PressScale
      accessibilityRole={multiple ? 'checkbox' : 'radio'}
      accessibilityLabel={option.detail ? `${option.label}. ${option.detail}` : option.label}
      accessibilityState={multiple ? { checked: on } : { selected: on, checked: on }}
      sense="select"
      onPress={onPress}
      scaleTo={0.98}
      style={styles.row}
    >
      <Animated.View style={[styles.bar, { backgroundColor: theme.primary }, bar]} />
      <Text style={[styles.rowIndex, { color: on ? theme.primary : 'rgba(255,255,255,0.32)' }]}>{String(index + 1).padStart(2, '0')}</Text>
      <View style={styles.rowText}>
        <Animated.Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
          style={[styles.rowLabel, { fontSize: labelSize, lineHeight: Math.round(labelSize * 1.15), letterSpacing: -labelSize * 0.03 }, ink]}
        >
          {option.label}
        </Animated.Text>
        {option.detail ? (
          <Text numberOfLines={2} style={[styles.rowDetail, { color: on ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.46)' }]}>
            {option.detail}
          </Text>
        ) : null}
      </View>
      {option.glyph ? <View style={styles.rowGlyph}>{option.glyph(on ? theme.primary : 'rgba(255,255,255,0.4)')}</View> : null}
      <Tick on={on} square={multiple} />
    </PressScale>
  );
}

/** Oversized numerals for small counted choices (days, minutes). */
export function NumeralChoice<T extends number>({
  options,
  value,
  onChange,
  label,
  caption,
  describe,
}: {
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  caption?: string;
  describe?: (value: T) => string;
}) {
  const { numeralSize } = useStageMetrics();
  const size = Math.round(numeralSize * (options.length > 4 ? 0.62 : 0.72));
  return (
    <View>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.numerals}>
        {options.map((option, index) => (
          <StaggerItem key={option} index={index} delay={CHOICE_DELAY} style={styles.numeralSlot}>
            <Numeral size={size} on={option === value} label={describe ? describe(option) : String(option)} onPress={() => onChange(option)}>
              {option}
            </Numeral>
          </StaggerItem>
        ))}
      </View>
      {caption ? <Text style={styles.caption}>{caption}</Text> : null}
    </View>
  );
}

function Numeral({ size, on, label, onPress, children }: { size: number; on: boolean; label: string; onPress: () => void; children: ReactNode }) {
  const theme = useTheme();
  const lit = useLit(on);
  const pop = usePop(on);
  const figure = useAnimatedStyle(() => ({
    color: interpolateColor(lit.value, [0, 1], ['rgba(255,255,255,0.3)', theme.primary]),
    opacity: 0.88 + lit.value * 0.12,
  }));
  const bar = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(lit.value, [0, 1], ['rgba(255,255,255,0.12)', theme.primary]),
    transform: [{ scaleY: 0.55 + lit.value * 0.45 }],
  }));
  const tick = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return (
    <PressScale accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ selected: on, checked: on }} sense="select" onPress={onPress} scaleTo={0.92} style={styles.numeral}>
      <Animated.Text style={[styles.numeralText, { fontSize: size, lineHeight: Math.round(size * 1.1), letterSpacing: -size * 0.04 }, figure]}>{children}</Animated.Text>
      <Animated.View style={[styles.numeralBar, bar, tick]} />
    </PressScale>
  );
}

/** Melts the photo's left edge into the row, so the words always sit on a plain surface. */
function RowShade() {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <Svg pointerEvents="none" width="100%" height="100%" style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          <Stop offset={0} stopColor={ROW_SURFACE} stopOpacity={1} />
          <Stop offset={0.42} stopColor={ROW_SURFACE} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

/**
 * Photo rows for one or many picks: every row is the same height, the words sit on a plain surface
 * and the photo stays clear at the trailing edge. An option without a photo is a slim text row.
 */
export function PhotoListChoice<T extends string>({
  options,
  value,
  onChange,
  multiple,
  sex,
  label,
}: {
  options: PhotoListOption<T>[];
  value: T | T[] | null;
  onChange: (value: T) => void;
  multiple?: boolean;
  sex?: AthleteSex | null;
  label: string;
}) {
  const isOn = (option: T) => (Array.isArray(value) ? value.includes(option) : value === option);
  return (
    <View accessibilityRole={multiple ? undefined : 'radiogroup'} accessibilityLabel={label} style={styles.photoList}>
      {options.map((option, index) => (
        <StaggerItem key={option.value} index={index} delay={CHOICE_DELAY}>
          <PhotoRow option={option} on={isOn(option.value)} multiple={!!multiple} sex={sex} onPress={() => onChange(option.value)} />
        </StaggerItem>
      ))}
    </View>
  );
}

function PhotoRow<T extends string>({
  option,
  on,
  multiple,
  sex,
  onPress,
}: {
  option: PhotoListOption<T>;
  on: boolean;
  multiple: boolean;
  sex?: AthleteSex | null;
  onPress: () => void;
}) {
  const theme = useTheme();
  const lit = useLit(on);
  const ring = useAnimatedStyle(() => ({ opacity: lit.value }));
  return (
    <PressScale
      accessibilityRole={multiple ? 'checkbox' : 'radio'}
      accessibilityLabel={option.detail ? `${option.label}. ${option.detail}` : option.label}
      accessibilityState={multiple ? { checked: on } : { selected: on, checked: on }}
      sense="select"
      onPress={onPress}
      scaleTo={0.98}
      style={[styles.photoRow, option.photo ? null : styles.photoRowSlim]}
    >
      {option.photo ? (
        <View style={styles.photoRowStill}>
          <LivingPhoto source={stillSource(option.photo, sex)} motion="none" style={StyleSheet.absoluteFill} />
          <RowShade />
        </View>
      ) : null}
      <Tick on={on} square={multiple} />
      <View style={[styles.photoRowText, option.photo ? styles.photoRowTextClear : null]}>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={styles.photoRowLabel}>
          {option.label}
        </Text>
        {option.detail ? (
          <Text numberOfLines={2} style={styles.photoRowDetail}>
            {option.detail}
          </Text>
        ) : null}
      </View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.photoRowRing, { borderColor: theme.primary }, ring]} />
    </PressScale>
  );
}

/** Pill tags for multi-select lists; `strike` crosses out what gets filtered away. */
export function TagChoice<T extends string>({
  options,
  value,
  onChange,
  strike,
  label,
}: {
  options: { value: T; label: string }[];
  value: T[];
  onChange: (value: T) => void;
  strike?: boolean;
  label: string;
}) {
  return (
    <View accessibilityLabel={label} style={styles.tags}>
      {options.map((option, index) => (
        <StaggerItem key={option.value} index={index} delay={CHOICE_DELAY}>
          <Tag label={option.label} on={value.includes(option.value)} strike={!!strike} onPress={() => onChange(option.value)} />
        </StaggerItem>
      ))}
    </View>
  );
}

function Tag({ label, on, strike, onPress }: { label: string; on: boolean; strike: boolean; onPress: () => void }) {
  const theme = useTheme();
  const lit = useLit(on);
  const pop = usePop(on);
  const surface = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(lit.value, [0, 1], ['rgba(255,255,255,0.08)', theme.primary]),
    borderColor: interpolateColor(lit.value, [0, 1], ['rgba(255,255,255,0.3)', theme.primary]),
    opacity: 0.92 + lit.value * 0.08 * pop.value,
  }));
  const ink = useAnimatedStyle(() => ({ color: interpolateColor(lit.value, [0, 1], ['#FFFFFF', theme.onPrimary]) }));
  return (
    <PressScale accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: on }} sense="select" onPress={onPress} scaleTo={0.94}>
      <Animated.View style={[styles.tag, on ? styles.tagGlow : null, surface]}>
        <Animated.Text style={[styles.tagText, on && strike ? styles.struck : null, ink]}>{label}</Animated.Text>
      </Animated.View>
    </PressScale>
  );
}

/** 1–5 rising bars; the chosen word is spoken in the title, not in a label grid. */
export function ScaleChoice({ value, onChange, words, label }: { value: number; onChange: (value: number) => void; words: string[]; label: string }) {
  const theme = useTheme();
  const { compact } = useStageMetrics();
  const tallest = compact ? 112 : 138;
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[styles.scale, { height: tallest + 30 }]}>
      {words.map((word, index) => {
        const level = index + 1;
        const on = level === value;
        const filled = level <= value;
        return (
          <PressScale
            key={word}
            accessibilityRole="radio"
            accessibilityLabel={`${level} of ${words.length}, ${word}`}
            accessibilityState={{ selected: on, checked: on }}
            sense="select"
            onPress={() => onChange(level)}
            scaleTo={0.94}
            style={styles.scaleStep}
          >
            <View
              style={[
                styles.scaleBar,
                {
                  height: Math.round(tallest * (0.3 + (0.7 * index) / Math.max(1, words.length - 1))),
                  backgroundColor: on ? theme.primary : filled ? 'rgba(199,255,50,0.38)' : 'rgba(255,255,255,0.1)',
                  borderColor: on ? theme.primary : 'rgba(255,255,255,0.14)',
                },
              ]}
            />
            <Text style={[styles.scaleNumber, { color: on ? theme.primary : 'rgba(255,255,255,0.5)' }]}>{level}</Text>
          </PressScale>
        );
      })}
    </View>
  );
}

const limeGlow = (radius: number, opacity: number) =>
  Platform.select({
    ios: { shadowColor: '#C7FF32', shadowOpacity: opacity, shadowRadius: radius, shadowOffset: { width: 0, height: 0 } },
    android: {},
    default: { boxShadow: `0 0 ${radius}px rgba(199,255,50,${opacity})` } as object,
  });

const styles = StyleSheet.create({
  marquee: { gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 62, paddingVertical: 8, paddingRight: 2 },
  bar: { position: 'absolute', left: -14, top: 12, bottom: 12, width: 3, borderRadius: 2 },
  rowIndex: { width: 22, fontSize: 12, fontWeight: '800', letterSpacing: 0.6, fontVariant: ['tabular-nums'] },
  rowText: { flex: 1, minWidth: 0 },
  rowLabel: { fontWeight: '800' },
  rowDetail: { fontSize: 13.5, lineHeight: 18, marginTop: 1 },
  rowGlyph: { width: 34, alignItems: 'center' },
  tickBox: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  tickIdle: {
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderColor: 'rgba(255,255,255,0.55)',
  },
  tickGlow: { ...limeGlow(10, 0.55) },
  tickSquare: { borderRadius: 8 },
  numerals: { flexDirection: 'row', gap: 6 },
  numeralSlot: { flex: 1 },
  numeral: { alignItems: 'center', paddingVertical: 4, minHeight: 64 },
  numeralText: { fontWeight: '800', fontVariant: ['tabular-nums'] },
  numeralBar: { height: 3, borderRadius: 2, alignSelf: 'stretch', marginTop: 6, marginHorizontal: 6 },
  caption: { color: 'rgba(255,255,255,0.55)', fontSize: 13, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase', textAlign: 'center', marginTop: 12 },
  photoList: { gap: 10 },
  photoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    height: 80,
    paddingLeft: 16,
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: ROW_SURFACE,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  photoRowSlim: { height: 62 },
  photoRowStill: { position: 'absolute', top: 0, right: 0, bottom: 0, width: ROW_PHOTO_WIDTH },
  photoRowText: { flex: 1, minWidth: 0, paddingRight: 16 },
  // The shade covers the photo's first stretch, so text may run a little way into it.
  photoRowTextClear: { paddingRight: ROW_PHOTO_WIDTH - 24 },
  photoRowLabel: { color: '#FFFFFF', fontSize: 17, lineHeight: 21, fontWeight: '800', letterSpacing: -0.35 },
  photoRowDetail: { color: 'rgba(255,255,255,0.66)', fontSize: 13, lineHeight: 17, marginTop: 3 },
  photoRowRing: { borderRadius: 22, borderWidth: 2 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tag: {
    minHeight: 46,
    paddingHorizontal: 18,
    borderRadius: 23,
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  tagGlow: { ...limeGlow(12, 0.35) },
  tagText: { fontSize: 16, fontWeight: '700' },
  struck: { textDecorationLine: 'line-through' },
  scale: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  scaleStep: { flex: 1, alignItems: 'stretch', justifyContent: 'flex-end' },
  scaleBar: { borderRadius: 14, borderWidth: StyleSheet.hairlineWidth },
  scaleNumber: { textAlign: 'center', fontSize: 14, fontWeight: '800', marginTop: 8, fontVariant: ['tabular-nums'] },
});

import { useEffect, useId, type ReactNode } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { PressScale } from '../motion';
import { photos, type PhotoKey } from '../photos';
import { useTheme } from '../theme';
import { useStageMetrics } from './metrics';

type Glyph = (color: string) => ReactNode;

export type ChoiceOption<T extends string> = { value: T; label: string; detail?: string; glyph?: Glyph };
export type PosterOption<T extends string> = ChoiceOption<T> & { photo: PhotoKey };

function Tick({ on, square }: { on: boolean; square?: boolean }) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.tickBox,
        square ? styles.tickSquare : null,
        on ? { backgroundColor: theme.primary, borderColor: theme.primary } : null,
      ]}
    >
      {on ? (
        <Svg width={14} height={14} viewBox="0 0 24 24">
          <Path d="m5 12.5 4.5 4.5L19 7" stroke={theme.onPrimary} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </Svg>
      ) : null}
    </View>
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
        <MarqueeRow key={option.value} index={index} option={option} on={isOn(option.value)} multiple={!!multiple} onPress={() => onChange(option.value)} />
      ))}
    </View>
  );
}

function MarqueeRow<T extends string>({ index, option, on, multiple, onPress }: { index: number; option: ChoiceOption<T>; on: boolean; multiple: boolean; onPress: () => void }) {
  const theme = useTheme();
  const { labelSize } = useStageMetrics();
  const lit = useSharedValue(on ? 1 : 0);

  useEffect(() => {
    lit.value = withTiming(on ? 1 : 0, { duration: 240 });
  }, [on, lit]);

  const ink = useAnimatedStyle(() => ({ color: interpolateColor(lit.value, [0, 1], ['rgba(255,255,255,0.46)', '#FFFFFF']) }));
  const bar = useAnimatedStyle(() => ({ opacity: lit.value, transform: [{ scaleY: 0.3 + lit.value * 0.7 }] }));

  return (
    <PressScale
      accessibilityRole={multiple ? 'checkbox' : 'radio'}
      accessibilityLabel={option.detail ? `${option.label}. ${option.detail}` : option.label}
      accessibilityState={multiple ? { checked: on } : { selected: on, checked: on }}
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
  const theme = useTheme();
  const { numeralSize } = useStageMetrics();
  const size = Math.round(numeralSize * (options.length > 4 ? 0.62 : 0.72));
  return (
    <View>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.numerals}>
        {options.map((option) => {
          const on = option === value;
          return (
            <PressScale
              key={option}
              accessibilityRole="radio"
              accessibilityLabel={describe ? describe(option) : String(option)}
              accessibilityState={{ selected: on, checked: on }}
              onPress={() => onChange(option)}
              scaleTo={0.92}
              style={styles.numeral}
            >
              <Text
                style={[
                  styles.numeralText,
                  { fontSize: size, lineHeight: Math.round(size * 1.1), letterSpacing: -size * 0.04, color: on ? theme.primary : 'rgba(255,255,255,0.3)' },
                ]}
              >
                {option}
              </Text>
              <View style={[styles.numeralBar, { backgroundColor: on ? theme.primary : 'rgba(255,255,255,0.12)' }]} />
            </PressScale>
          );
        })}
      </View>
      {caption ? <Text style={styles.caption}>{caption}</Text> : null}
    </View>
  );
}

function PosterShade() {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <Svg pointerEvents="none" width="100%" height="100%" style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset={0} stopColor="#000000" stopOpacity={0.4} />
          <Stop offset={0.34} stopColor="#000000" stopOpacity={0.04} />
          <Stop offset={0.62} stopColor="#000000" stopOpacity={0.45} />
          <Stop offset={1} stopColor="#000000" stopOpacity={0.9} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

/** Photo posters — the choice itself is a frame from the story. */
export function PosterChoice<T extends string>({
  options,
  value,
  onChange,
  multiple,
  label,
}: {
  options: PosterOption<T>[];
  value: T | T[] | null;
  onChange: (value: T) => void;
  multiple?: boolean;
  label: string;
}) {
  const theme = useTheme();
  const { posterHeight } = useStageMetrics();
  const isOn = (option: T) => (Array.isArray(value) ? value.includes(option) : value === option);
  return (
    <View accessibilityRole={multiple ? undefined : 'radiogroup'} accessibilityLabel={label} style={styles.posters}>
      {options.map((option) => {
        const on = isOn(option.value);
        return (
          <PressScale
            key={option.value}
            accessibilityRole={multiple ? 'checkbox' : 'radio'}
            accessibilityLabel={option.detail ? `${option.label}. ${option.detail}` : option.label}
            accessibilityState={multiple ? { checked: on } : { selected: on, checked: on }}
            onPress={() => onChange(option.value)}
            scaleTo={0.97}
            style={[styles.poster, { minHeight: posterHeight, borderColor: on ? theme.primary : 'rgba(255,255,255,0.12)', borderWidth: on ? 2 : StyleSheet.hairlineWidth }]}
          >
            <Image source={photos[option.photo]} resizeMode="cover" style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors />
            <View style={[StyleSheet.absoluteFill, { backgroundColor: on ? 'transparent' : 'rgba(0,0,0,0.3)' }]} />
            <PosterShade />
            <View style={styles.posterInner}>
              <View style={styles.posterTop}>
                {option.glyph ? <View style={styles.posterGlyph}>{option.glyph(on ? theme.primary : '#FFFFFF')}</View> : <View />}
                <Tick on={on} square={multiple} />
              </View>
              <View>
                <Text numberOfLines={1} style={styles.posterLabel}>
                  {option.label}
                </Text>
                {option.detail ? (
                  <Text numberOfLines={2} style={styles.posterDetail}>
                    {option.detail}
                  </Text>
                ) : null}
              </View>
            </View>
          </PressScale>
        );
      })}
    </View>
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
  const theme = useTheme();
  return (
    <View accessibilityLabel={label} style={styles.tags}>
      {options.map((option) => {
        const on = value.includes(option.value);
        return (
          <PressScale
            key={option.value}
            accessibilityRole="checkbox"
            accessibilityLabel={option.label}
            accessibilityState={{ checked: on }}
            onPress={() => onChange(option.value)}
            scaleTo={0.94}
            style={[styles.tag, on ? { backgroundColor: theme.primary, borderColor: theme.primary } : null]}
          >
            <Text style={[styles.tagText, on ? { color: theme.onPrimary } : null, on && strike ? styles.struck : null]}>{option.label}</Text>
          </PressScale>
        );
      })}
    </View>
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
            onPress={() => onChange(level)}
            scaleTo={0.94}
            style={styles.scaleStep}
          >
            <View
              style={[
                styles.scaleBar,
                {
                  height: Math.round(tallest * (0.3 + (0.7 * index) / Math.max(1, words.length - 1))),
                  backgroundColor: on ? theme.primary : filled ? 'rgba(200,255,50,0.38)' : 'rgba(255,255,255,0.1)',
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
    borderColor: 'rgba(255,255,255,0.28)',
  },
  tickSquare: { borderRadius: 8 },
  numerals: { flexDirection: 'row', gap: 6 },
  numeral: { flex: 1, alignItems: 'center', paddingVertical: 4, minHeight: 64 },
  numeralText: { fontWeight: '800', fontVariant: ['tabular-nums'] },
  numeralBar: { height: 3, borderRadius: 2, alignSelf: 'stretch', marginTop: 6, marginHorizontal: 6 },
  caption: { color: 'rgba(255,255,255,0.55)', fontSize: 13, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase', textAlign: 'center', marginTop: 12 },
  posters: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  poster: { flexGrow: 1, flexBasis: '46%', borderRadius: 22, overflow: 'hidden' },
  posterInner: { flex: 1, padding: 12, gap: 10, justifyContent: 'space-between' },
  posterTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  posterGlyph: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  posterLabel: { color: '#FFFFFF', fontSize: 18, fontWeight: '800', letterSpacing: -0.4 },
  posterDetail: { color: 'rgba(255,255,255,0.78)', fontSize: 12.5, lineHeight: 16, marginTop: 2 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tag: {
    minHeight: 46,
    paddingHorizontal: 18,
    borderRadius: 23,
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  tagText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  struck: { textDecorationLine: 'line-through' },
  scale: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  scaleStep: { flex: 1, alignItems: 'stretch', justifyContent: 'flex-end' },
  scaleBar: { borderRadius: 14, borderWidth: StyleSheet.hairlineWidth },
  scaleNumber: { textAlign: 'center', fontSize: 14, fontWeight: '800', marginTop: 8, fontVariant: ['tabular-nums'] },
});

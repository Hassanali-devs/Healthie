import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { settleCurve } from '../motion';
import { useTheme } from '../theme';
import { useStageMetrics } from './metrics';
import type { Copy } from './narrative';

/** Each word's own rise, and the gap before the next word starts. */
const WORD_MS = 620;
const WORD_GAP = 46;
/** Long titles finish on time: words past this index start together. */
const WORD_CAP = 9;
/** Room inside each word's mask so the text shadow isn't clipped. */
const MASK_PAD = 12;

type Run = { text: string; lime: boolean };

/** Splits a title on whitespace into words of styled runs; *asterisks* toggle lime and may sit mid-word, as in `*Sam*.` */
function wordsOf(title: string): Run[][] {
  const words: Run[][] = [];
  let current: Run[] = [];
  title.split('*').forEach((segment, index) => {
    const lime = index % 2 === 1;
    segment.split(/(\s+)/).forEach((token) => {
      if (!token) return;
      if (/^\s+$/.test(token)) {
        if (current.length) words.push(current);
        current = [];
        return;
      }
      current.push({ text: token, lime });
    });
  });
  if (current.length) words.push(current);
  return words;
}

/** Plays 0 → 1 over `duration` once, after the `delay` it mounted with; Reduce Motion lands it immediately. */
function useEntrance(duration: number, delay = 0): SharedValue<number> {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(reduceMotion ? 1 : 0);
  // Freeze the mount-time delay so later parent re-renders do not restart the cue.
  const [startDelay] = useState(delay);
  useEffect(() => {
    if (reduceMotion) return;
    progress.value = withDelay(startDelay, withTiming(1, { duration, easing: Easing.linear }));
  }, [duration, startDelay, reduceMotion, progress]);
  return progress;
}

function Word({ runs, index, total, clock, size, lineHeight, lime, tabular }: { runs: Run[]; index: number; total: number; clock: SharedValue<number>; size: number; lineHeight: number; lime: string; tabular?: boolean }) {
  const start = Math.min(index, WORD_CAP) * WORD_GAP;
  const travel = lineHeight * 0.9;
  const rise = useAnimatedStyle(() => {
    // Words typed in after the reveal (a name being entered) arrive already landed.
    const local = clock.value >= 1 ? 1 : settleCurve((clock.value * total - start) / WORD_MS);
    return { opacity: Math.min(1, local * 2.2), transform: [{ translateY: (1 - local) * travel }] };
  });
  return (
    <View style={[styles.mask, { marginRight: size * 0.24 }]}>
      <Animated.Text style={[styles.title, { fontSize: size, lineHeight, letterSpacing: -size * 0.035 }, tabular ? styles.tabular : null, rise]}>
        {runs.map((run, key) => (
          <Text key={key} style={run.lime ? { color: lime } : null}>
            {run.text}
          </Text>
        ))}
      </Animated.Text>
    </View>
  );
}

/** The headline rises word by word out of its own masks, like a title card. Mounted once per copy key. */
function TitleReveal({ title, plain, tabular }: { title: string; plain: string; tabular?: boolean }) {
  const theme = useTheme();
  const { titleSize } = useStageMetrics();
  const lineHeight = Math.round(titleSize * 1.06);
  const words = useMemo(() => wordsOf(title), [title]);
  const total = useMemo(() => WORD_MS + Math.min(words.length - 1, WORD_CAP) * WORD_GAP, [words.length]);
  const clock = useEntrance(total);

  return (
    <View accessible accessibilityRole="header" accessibilityLabel={plain} style={styles.titleRow}>
      {words.map((runs, index) => (
        <Word key={index} runs={runs} index={index} total={total} clock={clock} size={titleSize} lineHeight={lineHeight} lime={theme.primary} tabular={tabular} />
      ))}
    </View>
  );
}

/** Fades up after the headline; re-keyed by the caller to replay. */
function Rise({ delay, children, style }: { delay: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const progress = useEntrance(560, delay);
  const animated = useAnimatedStyle(() => {
    const t = settleCurve(progress.value);
    return { opacity: t, transform: [{ translateY: (1 - t) * 10 }] };
  });
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

/** The story answering back: a lime-ruled line that redraws itself whenever the person's choice changes what it says. */
function Reply({ text, delay }: { text: string; delay: number }) {
  const theme = useTheme();
  const progress = useEntrance(520, delay);
  const rule = useAnimatedStyle(() => ({ transform: [{ scaleY: settleCurve(progress.value) }] }));
  const line = useAnimatedStyle(() => {
    const t = settleCurve(progress.value);
    return { opacity: t, transform: [{ translateX: (1 - t) * -10 }] };
  });
  return (
    <View accessibilityLiveRegion="polite" style={styles.reply}>
      <Animated.View style={[styles.replyRule, { backgroundColor: theme.primary }, rule]} />
      <Animated.Text style={[styles.replyText, line]}>{text}</Animated.Text>
    </View>
  );
}

/** Title, subtitle, "so far" echo and reply that rewrite themselves from the person's own answers. */
export function MirrorCopy({ copy, echo, tabular }: { copy: Copy; echo?: string[]; /** Fixed-width digits, for a title that counts. */ tabular?: boolean }) {
  const theme = useTheme();
  const plain = copy.title.replace(/\*/g, '');
  const announced = useRef(copy.key);
  // Track the last rendered beat so a reply rewritten on the same key answers quickly.
  const [beat, setBeat] = useState({ key: copy.key, reply: copy.reply });
  let replyDelay = 520;
  if (copy.key === beat.key && copy.reply !== beat.reply) replyDelay = 60;
  if (copy.key !== beat.key || copy.reply !== beat.reply) {
    setBeat({ key: copy.key, reply: copy.reply });
  }

  useEffect(() => {
    if (announced.current === copy.key) return;
    announced.current = copy.key;
    AccessibilityInfo.announceForAccessibility(plain);
  }, [copy.key, plain]);

  return (
    <View style={styles.wrap}>
      <Rise key={copy.eyebrow} delay={0}>
        <Text style={[styles.eyebrow, { color: theme.primary }]}>{copy.eyebrow}</Text>
      </Rise>
      {echo && echo.length > 1 ? (
        <Text numberOfLines={1} accessibilityLabel={`So far: ${echo.join(', ')}`} style={styles.echo}>
          {echo.map((item, index) => (
            <Text key={`${item}-${index}`}>
              {index ? <Text style={{ color: theme.primary }}>{'  ·  '}</Text> : null}
              {item}
            </Text>
          ))}
        </Text>
      ) : null}
      <TitleReveal key={copy.key} title={copy.title} plain={plain} tabular={tabular} />
      {copy.subtitle ? (
        <Rise key={`${copy.key}-sub`} delay={260}>
          <Text style={styles.subtitle}>{copy.subtitle}</Text>
        </Rise>
      ) : null}
      {copy.reply ? <Reply key={copy.reply} text={copy.reply} delay={replyDelay} /> : null}
    </View>
  );
}

export function FinePrint({ title, children, style }: { title?: string; children: string; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return (
    <View style={[styles.fine, style]}>
      <View style={[styles.fineDot, { backgroundColor: theme.primary }]} />
      <Text style={styles.fineText}>
        {title ? <Text style={styles.fineTitle}>{title}. </Text> : null}
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 22 },
  eyebrow: { fontSize: 11.5, fontWeight: '800', letterSpacing: 1.6, textTransform: 'uppercase', marginBottom: 8 },
  echo: { color: 'rgba(255,255,255,0.62)', fontSize: 12.5, fontWeight: '600', letterSpacing: 0.2, marginBottom: 10 },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end' },
  mask: { overflow: 'hidden', paddingVertical: MASK_PAD, marginVertical: -MASK_PAD, paddingHorizontal: 4, marginHorizontal: -4, maxWidth: '100%' },
  title: {
    color: '#FFFFFF',
    fontWeight: '800',
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 14,
  },
  tabular: { fontVariant: ['tabular-nums'] },
  subtitle: { color: 'rgba(255,255,255,0.74)', fontSize: 16, lineHeight: 22, marginTop: 10, maxWidth: 520 },
  reply: { flexDirection: 'row', alignItems: 'stretch', gap: 10, marginTop: 12, maxWidth: 520 },
  replyRule: { width: 2, borderRadius: 1, transformOrigin: 'top' },
  replyText: { flex: 1, color: '#FFFFFF', fontSize: 14.5, lineHeight: 20, fontWeight: '700', letterSpacing: -0.1 },
  fine: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginTop: 14, maxWidth: 520 },
  fineDot: { width: 6, height: 6, borderRadius: 3, marginTop: 6 },
  fineText: { flex: 1, color: 'rgba(255,255,255,0.62)', fontSize: 13, lineHeight: 18 },
  fineTitle: { color: '#FFFFFF', fontWeight: '800' },
});

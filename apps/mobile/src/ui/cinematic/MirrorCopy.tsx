import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, Keyframe } from 'react-native-reanimated';
import { useTheme } from '../theme';
import { useStageMetrics } from './metrics';
import type { Copy } from './narrative';

const settleIn = Easing.bezier(0.16, 1, 0.3, 1);
const web = Platform.OS === 'web';

// Web uses presets: Reanimated web leaves custom entering keyframes absolutely positioned.
const titleIn = web
  ? FadeInDown.duration(480).easing(settleIn)
  : new Keyframe({
      0: { opacity: 0, transform: [{ translateY: 22 }] },
      100: { opacity: 1, transform: [{ translateY: 0 }], easing: settleIn },
    }).duration(520);

const subtitleIn = web
  ? FadeIn.duration(420).delay(200)
  : new Keyframe({
      0: { opacity: 0, transform: [{ translateY: 10 }] },
      35: { opacity: 0, transform: [{ translateY: 10 }] },
      100: { opacity: 1, transform: [{ translateY: 0 }], easing: settleIn },
    }).duration(620);

/** Title, subtitle and "so far" echo that rewrite themselves from the person's own answers. */
export function MirrorCopy({ copy, echo }: { copy: Copy; echo?: string[] }) {
  const theme = useTheme();
  const { titleSize } = useStageMetrics();
  const plain = copy.title.replace(/\*/g, '');
  const announced = useRef(copy.key);

  useEffect(() => {
    if (announced.current === copy.key) return;
    announced.current = copy.key;
    AccessibilityInfo.announceForAccessibility(plain);
  }, [copy.key, plain]);

  return (
    <View style={styles.wrap}>
      <Text style={[styles.eyebrow, { color: theme.primary }]}>{copy.eyebrow}</Text>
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
      <Animated.View key={copy.key} entering={titleIn}>
        <Text
          accessibilityRole="header"
          accessibilityLabel={plain}
          style={[styles.title, { fontSize: titleSize, lineHeight: Math.round(titleSize * 1.06), letterSpacing: -titleSize * 0.035 }]}
        >
          {copy.title.split('*').map((part, index) =>
            index % 2 ? (
              <Text key={index} style={{ color: theme.primary }}>
                {part}
              </Text>
            ) : (
              part
            ),
          )}
        </Text>
      </Animated.View>
      {copy.subtitle ? (
        <Animated.View key={`${copy.key}-sub`} entering={subtitleIn}>
          <Text style={styles.subtitle}>{copy.subtitle}</Text>
        </Animated.View>
      ) : null}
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
  title: {
    color: '#FFFFFF',
    fontWeight: '800',
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 14,
  },
  subtitle: { color: 'rgba(255,255,255,0.74)', fontSize: 16, lineHeight: 22, marginTop: 10, maxWidth: 520 },
  fine: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginTop: 14, maxWidth: 520 },
  fineDot: { width: 6, height: 6, borderRadius: 3, marginTop: 6 },
  fineText: { flex: 1, color: 'rgba(255,255,255,0.62)', fontSize: 13, lineHeight: 18 },
  fineTitle: { color: '#FFFFFF', fontWeight: '800' },
});

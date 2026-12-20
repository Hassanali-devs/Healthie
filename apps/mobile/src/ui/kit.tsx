import { useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
  type ScrollViewInstance,
} from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { FlexAiLockup, FlexBrandLoader, FlexHeaderLogo, FlexMark, FLEX_IDENTITY, useBrandLaunch } from '../brand';
import { FadeMount, PressScale, StaggerItem, useProgress } from './motion';
import { ResponsiveShell, useResponsive } from './responsive';
import { displayTitle } from '@/src/ui/typography';
import { useTheme, type AppTheme } from './theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Shown only while real work is pending. Pulse loops here; launch reveal lives in BrandLaunchProvider. */
export function BootScreen({ label }: { label?: string }) {
  const theme = useTheme();
  const { revealing } = useBrandLaunch();
  const status = label && label !== FLEX_IDENTITY.displayName ? label : null;
  return (
    <View style={[styles.fill, styles.center, { backgroundColor: theme.background }]}>
      <FadeMount>
        {status ? (
          <View style={styles.center}>
            <FlexMark size={64} />
            <Text style={{ color: theme.ink, fontSize: 18, fontWeight: '700', textAlign: 'center', paddingHorizontal: 24, marginTop: 16 }}>
              {status}
            </Text>
          </View>
        ) : revealing ? null : (
          <FlexBrandLoader loading mode="pulse" size={112} />
        )}
      </FadeMount>
    </View>
  );
}

export function Screen({
  children,
  footer,
}: {
  children: ReactNode;
  footer?: ReactNode;
  dark?: boolean;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useResponsive();
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.fill, { backgroundColor: theme.background, width: '100%' }]}>
      <ScrollView
        style={{ flex: 1, width: '100%' }}
        contentContainerStyle={{
          alignItems: 'stretch',
          paddingTop: insets.top + 8,
          paddingBottom: (footer ? 28 : 28) + insets.bottom,
          // Numeric width — percentage width inside ScrollView shrink-wraps on iOS.
          width,
          minWidth: width,
        }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        showsVerticalScrollIndicator={false}
      >
        <ResponsiveShell>{children}</ResponsiveShell>
      </ScrollView>
      {footer ? (
        <ResponsiveShell style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
          {footer}
        </ResponsiveShell>
      ) : null}
    </KeyboardAvoidingView>
  );
}

/** A tab's page. Every tab opens with the brand: the FLEX logo, or the FLEX AI lockup on the coach. */
export function TabScreen({
  children,
  brand = 'flex',
  autoScroll = false,
  /** Edge-to-edge hero (Home): no top safe-area pad, optional hidden brand row. */
  flushTop = false,
  showBrand = true,
}: {
  children: ReactNode;
  brand?: 'flex' | 'ai';
  /** Slow top→bottom scroll for full-page capture (e.g. ?fullSnap=1). */
  autoScroll?: boolean;
  flushTop?: boolean;
  showBrand?: boolean;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { tabBottomPad, width } = useResponsive();
  const scrollRef = useRef<ScrollViewInstance>(null);

  useEffect(() => {
    if (!autoScroll) return;
    let id: ReturnType<typeof setInterval> | undefined;
    let stop: ReturnType<typeof setTimeout> | undefined;
    // Hold at top so the first screenshot captures the hero before scrolling.
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    const start = setTimeout(() => {
      let y = 0;
      const step = 280;
      id = setInterval(() => {
        y += step;
        scrollRef.current?.scrollTo({ y, animated: true });
      }, 550);
      stop = setTimeout(() => {
        if (id) clearInterval(id);
      }, 16000);
    }, 1800);
    return () => {
      clearTimeout(start);
      if (id) clearInterval(id);
      if (stop) clearTimeout(stop);
    };
  }, [autoScroll]);

  return (
    <View style={[styles.fill, { backgroundColor: theme.background, width: '100%' }]}>
      <ScrollView
        ref={scrollRef}
        style={{ flex: 1, width: '100%' }}
        contentContainerStyle={{
          // Do not use flexGrow:1 — it gives percentage-height children a leftover
          // viewport to expand into (RowProgramCard became a full-screen blank slab).
          alignItems: 'stretch',
          paddingTop: flushTop ? 0 : insets.top + 6,
          paddingBottom: tabBottomPad + insets.bottom,
          // Numeric width — percentage width inside ScrollView shrink-wraps on iOS.
          width,
          minWidth: width,
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <ResponsiveShell noPad={flushTop}>
          {showBrand ? (
            <View style={styles.brandRow}>
              {brand === 'ai' ? <FlexAiLockup height={44} flush /> : <FlexHeaderLogo height={36} flush />}
            </View>
          ) : null}
          {children}
        </ResponsiveShell>
      </ScrollView>
    </View>
  );
}

export function StackHeader({ title, right }: { title: string; right?: ReactNode }) {
  const theme = useTheme();
  const router = useRouter();
  return (
    <View style={styles.headerRow}>
      <PressScale accessibilityRole="button" accessibilityLabel="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/today'))} style={[styles.circle, { backgroundColor: theme.card }]}>
        <Icon name="back" color={theme.ink} />
      </PressScale>
      <Text style={[styles.headerTitle, { color: theme.ink }]}>{title}</Text>
      {right ?? <View style={styles.circle} />}
    </View>
  );
}

export function Title({ children, subtitle }: { children: string; subtitle?: string }) {
  const theme = useTheme();
  const { titleSize } = useResponsive();
  return (
    <StaggerItem index={0} style={{ marginBottom: 16 }}>
      <Text accessibilityRole="header" style={{ color: theme.ink, ...displayTitle(titleSize + 4) }}>{children}</Text>
      {subtitle ? <Text style={{ color: theme.muted, fontSize: 15, lineHeight: 21, marginTop: 8 }}>{subtitle}</Text> : null}
    </StaggerItem>
  );
}

export function Eyebrow({ children }: { children: string }) {
  const theme = useTheme();
  return <Text style={{ color: theme.primary, fontSize: 12, fontWeight: '700', letterSpacing: 1.4, textTransform: 'uppercase', marginBottom: 6 }}>{children}</Text>;
}

export function Section({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={{ color: theme.ink, ...displayTitle(24) }}>{title}</Text>
      {action ? (
        <PressScale accessibilityRole="button" onPress={onAction}>
          <Text style={{ color: theme.primary, fontWeight: '800', fontSize: 13 }}>{action}</Text>
        </PressScale>
      ) : null}
    </View>
  );
}

export function Card({ children, style, index = 0 }: { children: ReactNode; style?: StyleProp<ViewStyle>; index?: number }) {
  const theme = useTheme();
  return (
    <StaggerItem index={index}>
      <View style={[styles.card, { backgroundColor: theme.card }, style]}>{children}</View>
    </StaggerItem>
  );
}

export function Button({ label, onPress, variant = 'primary', disabled }: { label: string; onPress: () => void; variant?: 'primary' | 'soft' | 'light'; disabled?: boolean }) {
  const theme = useTheme();
  const background = variant === 'primary' ? theme.primary : variant === 'soft' ? theme.primarySoft : theme.cardMuted;
  const color = variant === 'primary' ? theme.onPrimary : variant === 'soft' ? theme.primary : theme.ink;
  return (
    <PressScale accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} sense="commit" onPress={onPress} style={[styles.button, { backgroundColor: background, opacity: disabled ? 0.45 : 1 }]}>
      <Text style={{ color, fontSize: 16, fontWeight: '700' }}>{label}</Text>
    </PressScale>
  );
}

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  secureTextEntry,
  hint,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'email-address' | 'number-pad' | 'decimal-pad';
  secureTextEntry?: boolean;
  hint?: string;
}) {
  const theme = useTheme();
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={{ color: theme.muted, fontSize: 13, fontWeight: '600', marginBottom: 6 }}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.muted}
        keyboardType={keyboardType}
        secureTextEntry={secureTextEntry}
        autoCapitalize={keyboardType === 'email-address' ? 'none' : 'sentences'}
        style={[styles.input, { backgroundColor: theme.input, color: theme.ink }]}
      />
      {hint ? <Text style={{ color: theme.warning, marginTop: 6 }}>{hint}</Text> : null}
    </View>
  );
}

export function Choice({
  title,
  body,
  selected,
  onPress,
  image,
  glyph,
}: {
  title: string;
  body: string;
  selected?: boolean;
  onPress: () => void;
  image?: ReactNode;
  glyph?: ReactNode;
}) {
  const theme = useTheme();
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      sense="select"
      onPress={onPress}
      style={[
        styles.choice,
        {
          backgroundColor: selected ? theme.primarySoft : theme.card,
          borderColor: selected ? theme.primary : 'transparent',
        },
      ]}
    >
      {image}
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {glyph}
          <Text style={{ color: theme.ink, fontSize: 16, fontWeight: '700', flexShrink: 1 }}>{title}</Text>
        </View>
        <Text style={{ color: theme.muted, marginTop: 4 }}>{body}</Text>
      </View>
      <View style={[styles.radio, { borderColor: selected ? theme.primary : '#555', backgroundColor: selected ? theme.primary : 'transparent' }]} />
    </PressScale>
  );
}

export function Note({ title, body, icon }: { title: string; body: string; icon?: ReactNode }) {
  const theme = useTheme();
  return (
    <StaggerItem index={1}>
      <View style={[styles.note, { backgroundColor: theme.primarySoft, flexDirection: icon ? 'row' : 'column', gap: icon ? 12 : 0, alignItems: icon ? 'flex-start' : undefined }]}>
        {icon}
        <View style={{ flex: 1 }}>
          <Text style={{ color: theme.primary, fontWeight: '700' }}>{title}</Text>
          <Text style={{ color: theme.muted, marginTop: 4, lineHeight: 18 }}>{body}</Text>
        </View>
      </View>
    </StaggerItem>
  );
}

export function MacroBar({ label, value, target, color }: { label: string; value: number; target: number | null; color: string }) {
  const theme = useTheme();
  const width = target && target > 0 ? Math.min(1, value / target) : 0;
  const progress = useProgress(width, 120);
  const fillStyle = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));
  return (
    <View style={{ marginVertical: 6 }}>
      <View style={styles.sectionTight}>
        <Text style={{ color: theme.muted, fontSize: 13 }}>{label}</Text>
        <Text style={{ color: theme.ink, fontSize: 13, fontVariant: ['tabular-nums'], fontWeight: '700' }}>{target ? `${Math.round(value)} / ${Math.round(target)} g` : `${Math.round(value)} g`}</Text>
      </View>
      <View style={[styles.track, { backgroundColor: theme.input }]}>
        <Animated.View style={[{ height: 6, borderRadius: 6, backgroundColor: color }, fillStyle]} />
      </View>
    </View>
  );
}

export function Ring({ value, target, caption }: { value: number; target: number | null; caption: string }) {
  const theme = useTheme();
  const progress = target && target > 0 ? Math.min(1, value / target) : 0;
  const size = 118;
  const stroke = 10;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const animated = useProgress(progress, 100);
  const animatedProps = useAnimatedProps(() => ({
    strokeDasharray: [circumference * animated.value, circumference],
  }));

  return (
    <View accessibilityLabel={`${Math.round(value)} ${caption}`} style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={theme.input} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={theme.primary}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          animatedProps={animatedProps}
        />
      </Svg>
      <View style={[styles.center, StyleSheet.absoluteFill]}>
        <Text style={{ color: theme.ink, fontSize: 28, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{Math.round(value).toLocaleString('en-US')}</Text>
        <Text style={{ color: theme.muted, fontSize: 11, marginTop: 2 }}>{caption}</Text>
      </View>
    </View>
  );
}

export function Metric({ label, value, detail, accent, index = 0, icon }: { label: string; value: string; detail: string; accent?: boolean; index?: number; icon?: ReactNode }) {
  const theme = useTheme();
  return (
    <StaggerItem index={index} style={{ flex: 1 }}>
      <View style={[styles.metric, { backgroundColor: accent ? theme.primary : theme.card }]}>
        {icon ? <View style={{ marginBottom: 10 }}>{icon}</View> : null}
        <Text style={{ color: accent ? theme.onPrimary : theme.ink, fontSize: 26, fontWeight: '800', letterSpacing: -0.8, fontVariant: ['tabular-nums'] }}>{value}</Text>
        <Text style={{ color: accent ? 'rgba(10,10,10,0.65)' : theme.muted, fontSize: 13, marginTop: 6 }}>{label}</Text>
        {detail ? <Text style={{ color: accent ? 'rgba(10,10,10,0.55)' : theme.muted, fontSize: 11, marginTop: 4 }}>{detail}</Text> : null}
      </View>
    </StaggerItem>
  );
}

export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      sense="select"
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? '#FFFFFF' : theme.chip,
        },
      ]}
    >
      <Text style={{ color: selected ? '#0A0A0A' : theme.ink, fontWeight: '700', fontSize: 13 }}>{label}</Text>
    </PressScale>
  );
}

export function Segment({ options, value, onChange }: { options: string[]; value: string; onChange: (value: string) => void }) {
  const theme = useTheme();
  return (
    <View style={[styles.segment, { backgroundColor: theme.input }]}>
      {options.map((option) => {
        const selected = option === value;
        return (
          <PressScale key={option} accessibilityRole="button" accessibilityState={{ selected }} sense="select" onPress={() => onChange(option)} style={[styles.segmentItem, selected ? { backgroundColor: '#FFFFFF' } : null]}>
            <Text style={{ color: selected ? '#0A0A0A' : theme.muted, fontWeight: '700', fontSize: 13 }}>{option}</Text>
          </PressScale>
        );
      })}
    </View>
  );
}

export function Banner({ text }: { text: string }) {
  const theme = useTheme();
  return <Text style={{ color: theme.warning, marginBottom: 10 }}>{text}</Text>;
}

export function useSolidGlass(): boolean {
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    const reader = AccessibilityInfo.isReduceTransparencyEnabled;
    if (!reader) return;
    reader().then(setSolid).catch(() => setSolid(false));
  }, []);
  return solid;
}

export function textStyle(theme: AppTheme, extra?: TextStyle): TextStyle {
  return { color: theme.ink, ...extra };
}

export function Icon({
  name,
  color,
  size = 22,
}: {
  name:
    | 'back'
    | 'home'
    | 'train'
    | 'fuel'
    | 'progress'
    | 'coach'
    | 'bell'
    | 'bolt'
    | 'clock'
    | 'explore'
    | 'search'
    | 'profile'
    | 'camera'
    | 'gallery'
    | 'flash'
    | 'snaps'
    | 'mic'
    | 'play'
    | 'pause'
    | 'plan'
    | 'bars'
    | 'flame'
    | 'heart'
    | 'sleep';
  color: string;
  size?: number;
}) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none' as const, stroke: color, strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  if (name === 'back') return <Svg {...common}><Path d="M15 5 8 12l7 7" /></Svg>;
  if (name === 'home') return <Svg {...common}><Path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" /></Svg>;
  if (name === 'train') return <Svg {...common}><Path d="M4 7v10M7 4v16M17 4v16M20 7v10M7 12h10" /></Svg>;
  if (name === 'flame') {
    return (
      <Svg {...common}>
        <Path d="M12 3c2 3.2-.2 5.2-1.2 6.4C9.5 11 9 12.2 9 13.6A3.4 3.4 0 0 0 12.4 17c2.2 0 3.6-1.8 3.6-4 0-3.2-2.2-5.4-4-10z" />
        <Path d="M10.2 16.2c.4 1.2 1.3 1.8 2.4 1.8 1.5 0 2.6-1.1 2.6-2.7" />
      </Svg>
    );
  }
  if (name === 'heart') {
    return (
      <Svg {...common}>
        <Path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
      </Svg>
    );
  }
  if (name === 'sleep') {
    return (
      <Svg {...common}>
        <Path d="M3 18h18" />
        <Path d="M5 18V11l7-5 7 5v7" />
        <Path d="M10 18v-4h4v4" />
      </Svg>
    );
  }
  if (name === 'plan') {
    return (
      <Svg {...common}>
        <Path d="M7 4v2M17 4v2" />
        <Path d="M5 8.5A1.5 1.5 0 0 1 6.5 7h11A1.5 1.5 0 0 1 19 8.5v10A1.5 1.5 0 0 1 17.5 20h-11A1.5 1.5 0 0 1 5 18.5z" />
        <Path d="M5 11h14" />
        <Path d="M9 14h.01M12 14h.01M15 14h.01M9 17h.01M12 17h.01" />
      </Svg>
    );
  }
  if (name === 'bars') {
    return (
      <Svg {...common}>
        <Path d="M6 19V11M12 19V6M18 19v-5" />
      </Svg>
    );
  }
  if (name === 'fuel') return <Svg {...common}><Path d="M4 3v6a3 3 0 0 0 6 0V3M7 3v18M19 14V3c-2.6.6-4 3-4 6v5zM19 14v7" /></Svg>;
  if (name === 'search') return <Svg {...common}><Path d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.3 15.3 20 20" /></Svg>;
  if (name === 'progress') return <Svg {...common}><Path d="M4 19V5m0 14h16M7 15l4-5 3 2 5-7" /></Svg>;
  if (name === 'bell') return <Svg {...common}><Path d="M6 16h12l-1.5-2V9a4.5 4.5 0 0 0-9 0v5zM10 18a2 2 0 0 0 4 0" /></Svg>;
  if (name === 'bolt') return <Svg {...common}><Path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z" /></Svg>;
  if (name === 'clock') return <Svg {...common}><Path d="M12 7v5l3 2" /><Path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z" /></Svg>;
  if (name === 'explore') return <Svg {...common}><Path d="m12 3 2.2 6.6L21 12l-6.8 2.4L12 21l-2.2-6.6L3 12l6.8-2.4z" /></Svg>;
  if (name === 'coach') {
    return (
      <Svg {...common}>
        <Path d="M5 7.5A2.5 2.5 0 0 1 7.5 5h6A2.5 2.5 0 0 1 16 7.5v4A2.5 2.5 0 0 1 13.5 14H10l-3.2 2.4c-.5.4-1.3 0-1.3-.6V7.5z" />
        <Path d="M16 9.5h.5A2.5 2.5 0 0 1 19 12v3.2c0 .6-.8 1-1.3.6L16 14.5" />
      </Svg>
    );
  }
  if (name === 'mic') {
    return (
      <Svg {...common}>
        <Path d="M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z" />
        <Path d="M5 11a7 7 0 0 0 14 0" />
        <Path d="M12 18v3" />
      </Svg>
    );
  }
  if (name === 'play') {
    return (
      <Svg {...common} fill={color} stroke="none">
        <Path d="M8 5.5v13l11-6.5z" />
      </Svg>
    );
  }
  if (name === 'pause') {
    return (
      <Svg {...common} fill={color} stroke="none">
        <Path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />
      </Svg>
    );
  }
  if (name === 'profile') return <Svg {...common}><Path d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4zM4 21a8 8 0 0 1 16 0" /></Svg>;
  if (name === 'camera') {
    return (
      <Svg {...common}>
        <Path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h2l1.2-1.6A1.5 1.5 0 0 1 10.9 4h2.2a1.5 1.5 0 0 1 1.2.4L15.5 6H17.5A2.5 2.5 0 0 1 20 8.5v8A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5z" />
        <Circle cx="12" cy="12.5" r="3.2" stroke={color} strokeWidth={1.8} fill="none" />
      </Svg>
    );
  }
  if (name === 'gallery') {
    return (
      <Svg {...common}>
        <Path d="M5 6.5A1.5 1.5 0 0 1 6.5 5h11A1.5 1.5 0 0 1 19 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 17.5z" />
        <Path d="m5 15 3.5-3.5L12 15l2.5-2.5L19 17" />
        <Circle cx="9" cy="9" r="1.2" fill={color} stroke="none" />
      </Svg>
    );
  }
  if (name === 'flash') {
    return (
      <Svg {...common}>
        <Path d="M13 2 5 13h6l-1 9 9-12h-6l0-8z" />
      </Svg>
    );
  }
  if (name === 'snaps') {
    return (
      <Svg {...common}>
        <Path d="M7 8.5A1.5 1.5 0 0 1 8.5 7h9A1.5 1.5 0 0 1 19 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 7 17.5z" />
        <Path d="M5 15.5V6.5A1.5 1.5 0 0 1 6.5 5H16" />
      </Svg>
    );
  }
  return <Svg {...common}><Path d="m12 3 2.2 6.6L21 12l-6.8 2.4L12 21l-2.2-6.6L3 12l6.8-2.4z" /></Svg>;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  brandRow: { height: 44, justifyContent: 'center', marginBottom: 10 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  headerTitle: { fontSize: 18, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.4 },
  circle: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  section: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18, marginBottom: 12 },
  sectionTight: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  card: { borderRadius: 28, padding: 16, marginBottom: 12 },
  button: { minHeight: 54, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  input: { minHeight: 50, borderRadius: 18, paddingHorizontal: 16, fontSize: 16 },
  choice: { minHeight: 76, borderRadius: 24, borderWidth: 1.5, padding: 12, marginBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5 },
  note: { borderRadius: 22, padding: 14, marginVertical: 8 },
  track: { height: 6, borderRadius: 6, overflow: 'hidden' },
  metric: { flex: 1, borderRadius: 24, padding: 16, minHeight: 120 },
  segment: { flexDirection: 'row', borderRadius: 18, padding: 4, marginBottom: 14 },
  segmentItem: { flex: 1, minHeight: 38, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  chip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999, marginRight: 8 },
});

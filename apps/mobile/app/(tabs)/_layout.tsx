import { Tabs, router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Keyboard, Platform, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { onCoachReminderTap } from '@/src/data/coachReminders';
import { onRunPromptTap } from '@/src/run/prompts';
import { RequireMember } from '@/src/state/guard';
import { PressScale } from '@/src/ui/motion';
import { useResponsive } from '@/src/ui/responsive';
import { SnapGlyph } from '@/src/ui/SnapMark';
import { useTheme } from '@/src/ui/theme';

type TabRoute = { key: string; name: string };
type TabBarProps = {
  state: { index: number; routes: TabRoute[] };
  navigateToTab: (routeKey: string) => void;
};

type DockIconName = 'home' | 'plan' | 'progress' | 'coach';

const TAB_META: Record<string, { icon: DockIconName; label: string }> = {
  today: { icon: 'home', label: 'Home' },
  train: { icon: 'plan', label: 'Plan' },
  progress: { icon: 'progress', label: 'Progress' },
  coach: { icon: 'coach', label: 'Coach' },
};

// Geometry measured off the reference dock (pt, for a ~400pt wide bar).
const BAR_HEIGHT = 68;
const FAB_SIZE = 64;
/** Snap circle's centre sits this far below the dock's top edge. */
const FAB_CENTER_Y = 5;
/** Dark gap between the Snap circle and the cradle cut into the dock. */
const FAB_GAP = 2.5;
const NOTCH_RADIUS = FAB_SIZE / 2 + FAB_GAP;
/** Radius of the shoulders where the dock's top edge rolls into the cradle. */
const NOTCH_FILLET = 15;
/** How far the Snap circle rises above the dock. */
const OVERHANG = NOTCH_RADIUS - FAB_CENTER_Y;

const ICON_SIZE = 26;
const ICON_TOP = 11;
const LABEL_BOTTOM = 15.5;
const DOCK_FILL = '#161616';
const INK = '#FFFFFF';

const labelStyle = {
  position: 'absolute' as const,
  bottom: LABEL_BOTTOM,
  fontSize: 11.5,
  lineHeight: 14,
  fontWeight: '500' as const,
  letterSpacing: 0.1,
};

/** Dock glyphs, drawn to match the reference: rounded 1.7pt outlines. */
function DockIcon({ name, color }: { name: DockIconName; color: string }) {
  const stroke = {
    stroke: color,
    strokeWidth: 1.7,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };
  return (
    <Svg width={ICON_SIZE} height={ICON_SIZE} viewBox="0 0 24 24">
      {name === 'home' ? (
        <Path
          {...stroke}
          d="M4.3 10.4 L10.9 4.6 a1.7 1.7 0 0 1 2.2 0 L19.7 10.4 V18.4 a1.7 1.7 0 0 1 -1.7 1.7 H15 V15.2 a3 3 0 0 0 -6 0 V20.1 H6 a1.7 1.7 0 0 1 -1.7 -1.7 Z"
        />
      ) : null}
      {name === 'plan' ? (
        <>
          <Rect {...stroke} x={3.7} y={5.2} width={16.6} height={15.2} rx={3.6} />
          <Path {...stroke} d="M8.2 3.6 V6.9 M15.8 3.6 V6.9 M3.7 10.2 H20.3" />
          <Circle cx={10} cy={13.9} r={0.95} fill={color} />
          <Circle cx={14} cy={13.9} r={0.95} fill={color} />
          <Circle cx={10} cy={17} r={0.95} fill={color} />
          <Circle cx={14} cy={17} r={0.95} fill={color} />
        </>
      ) : null}
      {name === 'progress' ? (
        <>
          <Rect {...stroke} x={4.85} y={13.6} width={2.85} height={5.7} rx={1.42} />
          <Rect {...stroke} x={10.55} y={9.5} width={2.85} height={9.8} rx={1.42} />
          <Rect {...stroke} x={16.25} y={4.7} width={2.85} height={14.6} rx={1.42} />
        </>
      ) : null}
      {name === 'coach' ? (
        <>
          <Circle {...stroke} cx={12} cy={7.6} r={3.7} />
          <Path
            {...stroke}
            d="M4.5 19 C4.5 16 6.9 13.9 9.9 13.9 h4.2 c3 0 5.4 2.1 5.4 5.1 a1.5 1.5 0 0 1 -1.5 1.5 H6 a1.5 1.5 0 0 1 -1.5 -1.5 Z"
          />
        </>
      ) : null}
    </Svg>
  );
}

function TabItem({
  selected,
  icon,
  label,
  onPress,
}: {
  selected: boolean;
  icon: DockIconName;
  label: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  const color = selected ? theme.primary : INK;

  return (
    <PressScale
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      sense="select"
      onPress={onPress}
      style={{ flex: 1, height: BAR_HEIGHT, alignItems: 'center' }}
    >
      <View style={{ position: 'absolute', top: ICON_TOP }}>
        <DockIcon name={icon} color={color} />
      </View>
      <Text
        numberOfLines={1}
        allowFontScaling={false}
        style={[labelStyle, { color, fontWeight: selected ? '600' : '500' }]}
      >
        {label}
      </Text>
    </PressScale>
  );
}

/** Centre slot: flat lime Snap circle seated in the cradle, label on the shared baseline. */
function SnapSlot({ width }: { width: number }) {
  const theme = useTheme();
  // Reference measurement: outer mark ≈ 60% of lime diameter.
  const glyphSize = Math.round(FAB_SIZE * 0.6);
  return (
    <View style={{ width, height: BAR_HEIGHT, alignItems: 'center' }} pointerEvents="box-none">
      <PressScale
        accessibilityRole="button"
        accessibilityLabel="Snap food"
        sense="commit"
        onPress={() => router.push('/snap')}
        hitSlop={6}
        style={{
          position: 'absolute',
          top: FAB_CENTER_Y - FAB_SIZE / 2,
          left: (width - FAB_SIZE) / 2,
          width: FAB_SIZE,
          height: FAB_SIZE,
          borderRadius: FAB_SIZE / 2,
          backgroundColor: theme.primary,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <SnapGlyph color={theme.onPrimary} size={glyphSize} />
      </PressScale>
      <Text
        numberOfLines={1}
        allowFontScaling={false}
        style={[labelStyle, { color: INK }]}
        onPress={() => router.push('/snap')}
      >
        Snap
      </Text>
    </View>
  );
}

/** Pill with a circular cradle, concentric with the Snap circle, cut into its top edge. */
function dockPath(width: number, height: number) {
  const r = height / 2;
  const cx = width / 2;
  const R = NOTCH_RADIUS;
  const F = NOTCH_FILLET;
  const cy = FAB_CENTER_Y;
  // Shoulder fillets are tangent to the top edge and to the cradle circle.
  const dx = Math.sqrt((R + F) ** 2 - (F - cy) ** 2);
  const tx = (F * dx) / (R + F);
  const ty = F + (F * (cy - F)) / (R + F);
  const largeArc = ty < cy ? 1 : 0;
  return [
    `M ${r} 0`,
    `L ${cx - dx} 0`,
    `A ${F} ${F} 0 0 1 ${cx - dx + tx} ${ty}`,
    `A ${R} ${R} 0 ${largeArc} 0 ${cx + dx - tx} ${ty}`,
    `A ${F} ${F} 0 0 1 ${cx + dx} 0`,
    `L ${width - r} 0`,
    `A ${r} ${r} 0 0 1 ${width - r} ${height}`,
    `L ${r} ${height}`,
    `A ${r} ${r} 0 0 1 ${r} 0`,
    'Z',
  ].join(' ');
}

function DockBackground({ width, height }: { width: number; height: number }) {
  const d = useMemo(() => dockPath(width, height), [width, height]);
  return (
    <Svg
      width={width}
      height={height}
      style={{ position: 'absolute', left: 0, top: 0 }}
      pointerEvents="none"
    >
      <Defs>
        {/* Matte charcoal with the soft highlight the reference has along its top edge */}
        <LinearGradient id="dockFill" x1={0} y1={0} x2={0} y2={height} gradientUnits="userSpaceOnUse">
          <Stop offset={0} stopColor="#262626" />
          <Stop offset={0.09} stopColor="#1B1B1B" />
          <Stop offset={0.22} stopColor={DOCK_FILL} />
          <Stop offset={0.9} stopColor={DOCK_FILL} />
          <Stop offset={1} stopColor="#1E1E1E" />
        </LinearGradient>
        <LinearGradient id="dockRim" x1={0} y1={0} x2={0} y2={height} gradientUnits="userSpaceOnUse">
          <Stop offset={0} stopColor="#FFFFFF" stopOpacity={0.3} />
          <Stop offset={0.2} stopColor="#FFFFFF" stopOpacity={0.07} />
          <Stop offset={0.85} stopColor="#FFFFFF" stopOpacity={0.05} />
          <Stop offset={1} stopColor="#FFFFFF" stopOpacity={0.12} />
        </LinearGradient>
      </Defs>
      {/* Keeps the gap under the Snap circle dark, so page text scrolling behind the dock cannot show through it */}
      <Circle cx={width / 2} cy={FAB_CENTER_Y} r={NOTCH_RADIUS} fill="#000000" />
      <Path d={d} fill="url(#dockFill)" stroke="url(#dockRim)" strokeWidth={0.75} />
    </Svg>
  );
}

function TabBar({ state, navigateToTab }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const { tabBarMax, gutter, width } = useResponsive();
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const barWidth = Math.min(width - gutter * 2, tabBarMax ?? width - gutter * 2);
  // Reference spacing: tab centres at 13% / 31% / 50% / 69% / 87% of the dock.
  const sidePadding = Math.round(barWidth * 0.04);
  const snapSlot = Math.max(Math.round(barWidth * 0.19), FAB_SIZE + 8);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => setKeyboardVisible(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const visible = state.routes.filter((r: TabRoute) => r.name in TAB_META);
  const left = visible.filter((r: TabRoute) => r.name === 'today' || r.name === 'train');
  const right = visible.filter((r: TabRoute) => r.name === 'progress' || r.name === 'coach');

  const renderTab = (route: TabRoute) => {
    const index = state.routes.findIndex((r: TabRoute) => r.key === route.key);
    const meta = TAB_META[route.name];
    return (
      <TabItem
        key={route.key}
        selected={state.index === index}
        icon={meta.icon}
        label={meta.label}
        onPress={() => navigateToTab(route.key)}
      />
    );
  };

  // Floating dock paints over the keyboard if left up — hide for the whole keyboard session.
  if (keyboardVisible) {
    return <View style={{ height: 0 }} pointerEvents="none" />;
  }

  return (
    <View style={{ height: 0 }} pointerEvents="box-none">
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          width: '100%',
          alignItems: 'center',
          paddingHorizontal: gutter,
          paddingBottom: Math.max(insets.bottom - 4, 8),
        }}
      >
        {/* Tall enough to contain the raised Snap circle, so all of it is tappable */}
        <View
          pointerEvents="box-none"
          style={{
            width: barWidth,
            maxWidth: '100%',
            height: BAR_HEIGHT + OVERHANG,
            paddingTop: OVERHANG,
            alignSelf: 'center',
          }}
        >
          <View style={{ width: '100%', height: BAR_HEIGHT }} pointerEvents="box-none">
            <DockBackground width={barWidth} height={BAR_HEIGHT} />
            <View
              pointerEvents="box-none"
              style={{ flexDirection: 'row', height: BAR_HEIGHT, paddingHorizontal: sidePadding }}
            >
              {left.map(renderTab)}
              <SnapSlot width={snapSlot} />
              {right.map(renderTab)}
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

/** Waits inside the signed-in app, so a reminder tapped from a cold start opens once there's a chat to open. */
function CoachReminderTaps() {
  useEffect(() => onCoachReminderTap(() => router.push('/(tabs)/coach')), []);
  // "Still running?" and vehicle prompts open the run; their Finish button opens the finish question.
  useEffect(() => onRunPromptTap((action) => router.push(action === 'finish' ? '/run/active?ask=finish' : '/run/active')), []);
  return null;
}

export default function TabsLayout() {
  return (
    <RequireMember>
      <CoachReminderTaps />
      <Tabs
        tabBar={(props) => <TabBar state={props.state} navigateToTab={props.navigateToTab} />}
        screenOptions={{
          headerShown: false,
          tabBarHideOnKeyboard: true,
          sceneStyle: { backgroundColor: '#000000', width: '100%', flex: 1 },
        }}
      >
        <Tabs.Screen name="today" options={{ title: 'Home' }} />
        <Tabs.Screen name="train" options={{ title: 'Plan' }} />
        {/* Fuel stays routable from Home / Snap / nutrition — just not in the dock */}
        <Tabs.Screen name="fuel" options={{ href: null, title: 'Fuel' }} />
        <Tabs.Screen name="progress" options={{ title: 'Progress' }} />
        <Tabs.Screen name="coach" options={{ title: 'Coach' }} />
      </Tabs>
    </RequireMember>
  );
}

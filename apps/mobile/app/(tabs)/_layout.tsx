import { Tabs } from 'expo-router';
import { Text, View } from 'react-native';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RequireMember } from '@/src/state/guard';
import { Icon, useSolidGlass } from '@/src/ui/kit';
import { PressScale } from '@/src/ui/motion';
import { useResponsive } from '@/src/ui/responsive';
import { useTheme } from '@/src/ui/theme';

const ICONS = {
  today: 'home',
  train: 'explore',
  fuel: 'fuel',
  progress: 'progress',
  coach: 'coach',
} as const;

const LABELS = {
  today: 'Home',
  train: 'Explore',
  fuel: 'Fuel',
  progress: 'Analytic',
  coach: 'Coach',
} as const;

function TabItem({
  selected,
  icon,
  label,
  onPress,
  compact,
}: {
  selected: boolean;
  icon: (typeof ICONS)[keyof typeof ICONS];
  label: string;
  onPress: () => void;
  compact?: boolean;
}) {
  const theme = useTheme();
  const pill = useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(selected ? 1 : 0.94, { damping: 16, stiffness: 220 }) }],
  }));

  return (
    <PressScale
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      sense="select"
      onPress={onPress}
      style={{ flex: 1, maxWidth: compact ? 72 : 96, height: 56, alignItems: 'center', justifyContent: 'center' }}
    >
      <Animated.View
        style={[
          {
            minWidth: compact ? 58 : 72,
            height: 52,
            paddingHorizontal: compact ? 8 : 12,
            borderRadius: 26,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: selected ? 'rgba(200,255,50,0.14)' : 'transparent',
          },
          pill,
        ]}
      >
        <Icon name={icon} color={selected ? theme.primary : theme.muted} />
        <Text style={{ color: selected ? theme.primary : theme.muted, fontSize: 10, fontWeight: '700', marginTop: 2 }}>{label}</Text>
      </Animated.View>
    </PressScale>
  );
}

function TabBar({
  state,
  navigateToTab,
}: {
  state: { index: number; routes: { key: string; name: string }[] };
  navigateToTab: (routeKey: string) => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const solid = useSolidGlass();
  const { isPhone, tabBarMax, gutter, isDesktop } = useResponsive();

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        alignItems: 'center',
        paddingHorizontal: gutter,
        paddingBottom: Math.max(insets.bottom, 12),
      }}
    >
      <View
        style={{
          width: '100%',
          maxWidth: tabBarMax ?? (isPhone ? undefined : 680),
          height: isDesktop ? 76 : 72,
          borderRadius: 36,
          backgroundColor: solid ? theme.card : theme.glass,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-around',
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.06)',
          shadowColor: '#000',
          shadowOpacity: 0.35,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 8 },
          paddingHorizontal: 8,
        }}
      >
        {state.routes.map((route, index) => {
          const selected = state.index === index;
          const icon = ICONS[route.name as keyof typeof ICONS] ?? 'home';
          const label = LABELS[route.name as keyof typeof LABELS] ?? route.name;
          return (
            <TabItem
              key={route.key}
              selected={selected}
              icon={icon}
              label={label}
              compact={isPhone}
              onPress={() => navigateToTab(route.key)}
            />
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <RequireMember>
      <Tabs
        tabBar={(props) => <TabBar {...props} />}
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: '#000000' },
        }}
      >
        <Tabs.Screen name="today" options={{ title: 'Home' }} />
        <Tabs.Screen name="train" options={{ title: 'Explore' }} />
        <Tabs.Screen name="fuel" options={{ title: 'Fuel' }} />
        <Tabs.Screen name="progress" options={{ title: 'Analytic' }} />
        <Tabs.Screen name="coach" options={{ title: 'Coach' }} />
      </Tabs>
    </RequireMember>
  );
}

import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions, type ImageSourcePropType } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { athleteSex, pairedPhotos, type AthleteSex } from '@/src/ui/photos';

/** Controlled presentation. Navigation and health sync stay with the caller. */
export type HealthStatus = 'connected' | 'disconnected' | 'syncing' | 'unavailable' | 'error';

export type HeroProps = {
  firstName?: string;
  /** Whose portrait stands behind the greeting. */
  sex?: AthleteSex | null;
  /** Localized by the caller from local time, e.g. "Good morning," */
  greeting: string;
  subtitle?: string;
  profileImage?: ImageSourcePropType;
  unreadNotifications?: boolean;
  /** Apple Health / Health Connect — only a provider this device actually supports. Omit all three to hide the row. */
  healthProvider?: string;
  healthStatus?: HealthStatus;
  /** Real last successful sync. Omit when unknown. */
  lastSyncLabel?: string;
  onNotifications: () => void;
  onProfile: () => void;
  onHealthPress?: () => void;
  /** False when the parent already applied the top safe-area inset. */
  applyTopInset?: boolean;
};

const A = {
  photo: require('../../assets/home-hero/hero-athlete.webp'),
  scrim: require('../../assets/home-hero/hero-scrim.png'),
  logo: require('../../assets/home-hero/flex-original-logo.png'),
  bell: require('../../assets/home-hero/bell.png'),
  user: require('../../assets/home-hero/profile.png'),
  health: require('../../assets/health/apple-health-icon.png'),
  chevron: require('../../assets/home-hero/chevron.png'),
};

const statuses: Record<HealthStatus, string> = {
  connected: 'Connected',
  disconnected: 'Connect health',
  syncing: 'Syncing…',
  unavailable: 'Not available',
  error: 'Sync needs attention',
};

export default function FlexHomeHero(p: HeroProps) {
  const inset = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const stacked = fontScale > 1.25 || width < 350;
  const top = p.applyTopInset === false ? 0 : inset.top;
  const connected = p.healthStatus === 'connected';
  const name = p.firstName?.trim();

  return (
    <View style={s.root}>
      <View style={s.scene}>
        <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
          {athleteSex(p.sex) === 'female' ? (
            <Image source={pairedPhotos.stage_age.female} resizeMode="cover" style={[s.photo, s.photoPortrait]} accessible={false} />
          ) : (
            <Image source={A.photo} resizeMode="cover" style={s.photo} accessible={false} />
          )}
          <Image source={A.scrim} resizeMode="stretch" style={s.scrim} accessible={false} />
        </View>
        <View style={[s.content, { paddingTop: top + 8 }]}>
          <View style={s.topRow}>
            <Image source={A.logo} resizeMode="contain" style={s.logo} accessibilityLabel="FLEX" />
            <View style={s.actions}>
              <Pressable
                onPress={p.onNotifications}
                accessibilityRole="button"
                accessibilityLabel={p.unreadNotifications ? 'Notifications, unread messages' : 'Notifications'}
                style={s.circle}
              >
                <Image source={A.bell} style={s.icon} accessible={false} />
                {p.unreadNotifications ? <View style={s.dot} /> : null}
              </Pressable>
              <Pressable onPress={p.onProfile} accessibilityRole="button" accessibilityLabel="Open profile" style={s.profile}>
                <Image source={p.profileImage || A.user} style={p.profileImage ? s.avatar : s.icon} resizeMode="cover" accessible={false} />
              </Pressable>
            </View>
          </View>
          <View style={[s.greeting, stacked && s.greetingStacked]}>
            <Text style={s.salutation}>{p.greeting}</Text>
            {name ? (
              <Text accessibilityRole="header" style={s.name}>
                {name}
              </Text>
            ) : null}
            {p.subtitle ? <Text style={s.subtitle}>{p.subtitle}</Text> : null}
          </View>
        </View>
      </View>
      {p.healthProvider && p.healthStatus && p.onHealthPress ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${p.healthProvider}, ${statuses[p.healthStatus]}${p.lastSyncLabel ? `, ${p.lastSyncLabel}` : ''}. Manage connection`}
        onPress={p.onHealthPress}
        style={s.healthRow}
      >
        <View style={s.healthIcon}>
          <Image source={A.health} style={s.healthLogo} resizeMode="contain" accessible={false} accessibilityIgnoresInvertColors />
        </View>
        <Text style={s.provider} numberOfLines={1}>
          {p.healthProvider}
        </Text>
        <View style={[s.statusDot, { backgroundColor: connected ? '#C7FF32' : '#A3A3A3' }]} />
        <Text style={[s.status, { color: connected ? '#C7FF32' : '#C5C5C5' }]} numberOfLines={1}>
          {statuses[p.healthStatus]}
        </Text>
        <View style={{ flex: 1 }} />
        {p.lastSyncLabel ? (
          <Text style={s.sync} numberOfLines={1}>
            {p.lastSyncLabel.replace(/^Last sync:\s*/, '').replace(/^Today,\s*/, '')}
          </Text>
        ) : null}
        <Image source={A.chevron} style={{ width: 14, height: 14, opacity: 0.7 }} accessible={false} />
      </Pressable>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  root: { backgroundColor: '#000', paddingBottom: 4 },
  scene: { minHeight: 206, overflow: 'hidden', backgroundColor: '#080808' },
  photo: { width: '100%', height: '100%', position: 'absolute' },
  // An upright portrait: give it the right side, so the face clears the greeting.
  photoPortrait: { width: '62%', right: 0 },
  scrim: { width: '100%', height: '100%', position: 'absolute' },
  content: { paddingHorizontal: 18, paddingBottom: 14 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 },
  logo: { width: 155, height: 43, marginLeft: -4 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  circle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(25,25,25,0.84)',
    borderWidth: 1,
    borderColor: '#454545',
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: { width: 24, height: 24 },
  dot: { position: 'absolute', right: 7, top: 7, width: 8, height: 8, borderRadius: 4, backgroundColor: '#C7FF32', borderWidth: 1, borderColor: '#191919' },
  profile: {
    width: 46,
    height: 46,
    borderRadius: 23,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#555',
    backgroundColor: '#242424',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: { width: '100%', height: '100%' },
  greeting: { marginTop: 12, width: '49%', minHeight: 84, alignSelf: 'flex-start' },
  greetingStacked: { width: '100%', backgroundColor: 'rgba(0,0,0,0.72)', borderRadius: 12, padding: 8 },
  salutation: { fontSize: 19, fontWeight: '600', color: '#D7D7D7' },
  name: { fontSize: 38, fontWeight: '800', color: '#FFF', letterSpacing: -1.1 },
  subtitle: { fontSize: 15, lineHeight: 21, color: '#D0D0D0', marginTop: 3 },
  healthRow: {
    marginHorizontal: 16,
    marginTop: -14,
    height: 44,
    paddingLeft: 7,
    paddingRight: 12,
    backgroundColor: 'rgba(20,22,22,0.94)',
    borderRadius: 22,
    borderColor: 'rgba(255,255,255,0.1)',
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  healthIcon: { width: 30, height: 30, borderRadius: 8, overflow: 'hidden', backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center' },
  healthLogo: { width: 30, height: 30 },
  provider: { fontSize: 14, fontWeight: '700', color: '#FFF', flexShrink: 1 },
  statusDot: { width: 6, height: 6, borderRadius: 3, marginLeft: 2 },
  status: { fontSize: 12, fontWeight: '700', flexShrink: 1 },
  sync: { fontSize: 12, color: 'rgba(245,247,246,0.5)', fontWeight: '600', fontVariant: ['tabular-nums'] },
});

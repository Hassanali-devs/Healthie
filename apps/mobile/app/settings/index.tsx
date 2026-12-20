import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Alert, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { FlexHeaderLogo } from '@/src/brand';
import { useApp } from '@/src/state/app';
import { Stage, StageCTA, leaveStage } from '@/src/ui/cinematic';
import { PressScale } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';

type Link = { label: string; href: string };

const GROUPS: { title: string; items: Link[] }[] = [
  {
    title: 'Training & body',
    items: [
      { label: 'Goal', href: '/(onboarding)/goal' },
      { label: 'Timeline', href: '/(onboarding)/profile?beat=timeline' },
      { label: 'Units', href: '/settings/units' },
      { label: 'Sex', href: '/(onboarding)/sex' },
      { label: 'Health conditions', href: '/(onboarding)/conditions' },
      { label: 'Medications', href: '/(onboarding)/medications' },
    ],
  },
  {
    title: 'Health log',
    items: [
      { label: 'Glucose log', href: '/health/glucose' },
      { label: 'Blood pressure', href: '/health/bp' },
      { label: 'Sleep', href: '/health/sleep' },
      { label: 'Meds rhythm', href: '/health/meds' },
      { label: 'Progress photos', href: '/progress/photos' },
      { label: 'Snap media', href: '/snaps' },
    ],
  },
  {
    title: 'Account',
    items: [
      { label: 'Your coach', href: '/settings/coach' },
      { label: 'Reminders', href: '/settings/reminders' },
      { label: 'Health connections', href: '/settings/health' },
      { label: 'Sound & haptics', href: '/settings/sense' },
      { label: 'Coach voice', href: '/settings/voice' },
      { label: 'Snap preferences', href: '/settings/snap' },
      { label: 'Achievements & streaks', href: '/settings/gamification' },
      { label: 'Nutrition goals', href: '/nutrition/goals' },
      { label: 'Privacy', href: '/settings/privacy' },
      { label: 'Legal', href: '/legal' },
    ],
  },
];

export default function Settings() {
  const theme = useTheme();
  const { account, profile, setSession } = useApp();
  const name = (profile?.displayName ?? '').trim().split(/\s+/)[0] || null;
  const version = Constants.expoConfig?.version;

  async function logout() {
    await setSession(null);
    router.replace('/(auth)/welcome');
  }

  function confirmLogout() {
    Alert.alert('Log out?', 'Your logs stay on this device. Sign in again to see them.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: () => void logout() },
    ]);
  }

  return (
    <Stage
      quiet
      photo="portrait"
      sex={profile?.sex}
      chapters={[{ id: 'profile', label: 'Profile' }]}
      active={0}
      copy={{
        key: `settings.${name ?? 'you'}`,
        eyebrow: 'Your account',
        title: name ? `${name}'s *profile*` : 'Your *profile*',
        subtitle: account?.email ?? undefined,
      }}
      onBack={leaveStage}
      footer={<StageCTA id="logout" label="Log out" tone="skip" onPress={confirmLogout} />}
    >
      {GROUPS.map((group) => (
        <View key={group.title} style={[styles.panel, { backgroundColor: theme.glass, borderColor: 'rgba(255,255,255,0.08)' }]}>
          <Text style={[styles.groupTitle, { color: theme.primary }]}>{group.title}</Text>
          {group.items.map((item, index) => (
            <View key={item.href}>
              {index > 0 ? <View style={styles.rule} /> : null}
              <PressScale
                accessibilityRole="button"
                accessibilityLabel={item.label}
                onPress={() => router.push(item.href)}
                scaleTo={0.985}
                style={styles.row}
              >
                <Text style={styles.rowLabel}>{item.label}</Text>
                <Chevron />
              </PressScale>
            </View>
          ))}
        </View>
      ))}
      <View style={styles.signature}>
        <FlexHeaderLogo height={34} />
        {version ? <Text style={styles.version}>Version {version}</Text> : null}
      </View>
    </Stage>
  );
}

function Chevron() {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24">
      <Path d="M9 6l6 6-6 6" stroke="rgba(255,255,255,0.4)" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  panel: {
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 4,
    marginBottom: 12,
  },
  groupTitle: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.3,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  rule: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingVertical: 12,
  },
  signature: { alignItems: 'center', marginTop: 22, marginBottom: 6 },
  version: { color: 'rgba(255,255,255,0.4)', fontSize: 12, letterSpacing: 0.2, fontVariant: ['tabular-nums'] },
  rowLabel: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
    paddingRight: 12,
  },
});

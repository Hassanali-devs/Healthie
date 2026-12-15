import { router } from 'expo-router';
import { Pressable, Text } from 'react-native';
import { useApp } from '@/src/state/app';
import { Card, Screen, StackHeader, Title } from '@/src/ui/kit';
import { useTheme } from '@/src/ui/theme';

const LINKS = [
  ['Health', '/settings/health'],
  ['Notifications', '/settings/notifications'],
  ['Privacy', '/settings/privacy'],
  ['Sex', '/(onboarding)/sex'],
  ['Health conditions', '/(onboarding)/conditions'],
  ['Medications', '/(onboarding)/medications'],
  ['Glucose log', '/health/glucose'],
  ['Blood pressure', '/health/bp'],
  ['Sleep', '/health/sleep'],
  ['Meds rhythm', '/health/meds'],
  ['Progress photos', '/progress/photos'],
  ['Health connections', '/settings/health'],
  ['Goal', '/(onboarding)/goal'],
  ['Nutrition goals', '/nutrition/goals'],
  ['FORMIQ Plus', '/billing/subscribe'],
  ['Legal', '/legal'],
] as const;

export default function Settings() {
  const theme = useTheme();
  const { account, profile, setSession } = useApp();
  return (
    <Screen>
      <StackHeader title="Profile" />
      <Title subtitle={account?.email ?? ''}>{profile?.displayName || 'Your account'}</Title>
      <Card><Text style={{ color: theme.muted }}>Units: {profile?.unitSystem}. This account is stored on the device.</Text></Card>
      {LINKS.map(([label, href]) => (
        <Pressable key={href} accessibilityRole="button" onPress={() => router.push(href)} style={{ minHeight: 48, justifyContent: 'center' }}>
          <Text style={{ color: theme.ink, fontWeight: '600' }}>{label}</Text>
        </Pressable>
      ))}
      <Pressable accessibilityRole="button" onPress={async () => { await setSession(null); router.replace('/(auth)/welcome'); }} style={{ minHeight: 48, justifyContent: 'center' }}>
        <Text style={{ color: theme.warning, fontWeight: '700' }}>Log out</Text>
      </Pressable>
    </Screen>
  );
}

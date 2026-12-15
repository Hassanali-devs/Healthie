import { Redirect } from 'expo-router';
import { BootScreen } from '@/src/ui/kit';
import { useApp } from '@/src/state/app';

export default function Index() {
  const { ready, error, account, profile } = useApp();
  if (!ready) return <BootScreen />;
  if (error) return <BootScreen label="Local data unavailable" />;
  if (!account) return <Redirect href="/(auth)/welcome" />;
  if (!account.verified) return <Redirect href="/(auth)/verify" />;
  if (!profile?.onboardingComplete) return <Redirect href="/(onboarding)/sex" />;
  return <Redirect href="/(tabs)/today" />;
}

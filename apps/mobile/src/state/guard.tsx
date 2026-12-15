import { Redirect } from 'expo-router';
import type { ReactNode } from 'react';
import { BootScreen } from '../ui/kit';
import { useApp } from './app';

export function RequireAccount({ children }: { children: ReactNode }) {
  const { ready, error, account } = useApp();
  if (!ready) return <BootScreen />;
  if (error) return <BootScreen label="Local data unavailable" />;
  if (!account) return <Redirect href="/(auth)/welcome" />;
  return <>{children}</>;
}

export function RequireMember({ children }: { children: ReactNode }) {
  const { ready, error, account, profile } = useApp();
  if (!ready) return <BootScreen />;
  if (error) return <BootScreen label="Local data unavailable" />;
  if (!account) return <Redirect href="/(auth)/welcome" />;
  if (!profile?.onboardingComplete) return <Redirect href="/(onboarding)/sex" />;
  return <>{children}</>;
}

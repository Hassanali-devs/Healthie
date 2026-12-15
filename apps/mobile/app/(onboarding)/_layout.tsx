import { Stack } from 'expo-router';
import { RequireAccount } from '@/src/state/guard';
import { stackScreenOptions } from '@/src/ui/stackOptions';

export default function OnboardingLayout() {
  return (
    <RequireAccount>
      <Stack screenOptions={{ ...stackScreenOptions, animation: 'fade' }} />
    </RequireAccount>
  );
}

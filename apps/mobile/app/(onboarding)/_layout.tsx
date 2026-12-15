import { Stack } from 'expo-router';
import { RequireAccount } from '@/src/state/guard';
import { filmScreenOptions } from '@/src/ui/stackOptions';

export default function OnboardingLayout() {
  return (
    <RequireAccount>
      <Stack screenOptions={filmScreenOptions} />
    </RequireAccount>
  );
}

import { Stack } from 'expo-router';
import { RequireMember } from '@/src/state/guard';
import { filmScreenOptions } from '@/src/ui/stackOptions';

export default function SnapLayout() {
  return (
    <RequireMember>
      <Stack screenOptions={{ ...filmScreenOptions, headerShown: false }} />
    </RequireMember>
  );
}

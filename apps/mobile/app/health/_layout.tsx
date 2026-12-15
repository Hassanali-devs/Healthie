import { Stack } from 'expo-router';
import { RequireMember } from '@/src/state/guard';
import { stackScreenOptions } from '@/src/ui/stackOptions';

export default function HealthLayout() {
  return (
    <RequireMember>
      <Stack screenOptions={stackScreenOptions} />
    </RequireMember>
  );
}

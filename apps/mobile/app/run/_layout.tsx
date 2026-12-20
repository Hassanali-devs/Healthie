import { Stack } from 'expo-router';
import { RequireMember } from '@/src/state/guard';
import { stackScreenOptions } from '@/src/ui/stackOptions';

export default function RunLayout() {
  return (
    <RequireMember>
      <Stack screenOptions={stackScreenOptions}>
        <Stack.Screen name="index" />
        <Stack.Screen name="library" />
        <Stack.Screen name="workout" />
        <Stack.Screen name="setup" />
        <Stack.Screen name="countdown" options={{ gestureEnabled: false }} />
        <Stack.Screen name="active" options={{ gestureEnabled: false }} />
        <Stack.Screen name="complete" options={{ gestureEnabled: false }} />
        <Stack.Screen name="analytics" />
        <Stack.Screen name="log" />
        <Stack.Screen name="manual" />
        <Stack.Screen name="detail" />
        <Stack.Screen name="achievements" />
      </Stack>
    </RequireMember>
  );
}

import { Stack } from 'expo-router';
import { stackScreenOptions } from '@/src/ui/stackOptions';

export default function AuthLayout() {
  return <Stack screenOptions={stackScreenOptions} />;
}

import { Stack } from 'expo-router';
import { filmScreenOptions } from '@/src/ui/stackOptions';

export default function AuthLayout() {
  return <Stack screenOptions={filmScreenOptions} />;
}

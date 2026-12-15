import { Stack } from 'expo-router';
import { RequireAccount } from '@/src/state/guard';
import { stackScreenOptions } from '@/src/ui/stackOptions';

export default function Layout() {
  return <RequireAccount><Stack screenOptions={stackScreenOptions} /></RequireAccount>;
}

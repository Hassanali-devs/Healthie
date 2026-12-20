import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { BrandLaunchProvider } from '@/src/brand';
import '@/src/run/location';
import { CelebrationHost } from '@/src/gamification/CelebrationHost';
import { AppProvider } from '@/src/state/app';
import { DialogHost } from '@/src/ui/dialog';
import { filmScreenOptions, stackScreenOptions } from '@/src/ui/stackOptions';
import { startRunVoice } from '@/src/voice/runVoice';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => undefined);
  }, []);
  useEffect(() => startRunVoice(), []);
  return (
    <GestureHandlerRootView>
      <AppProvider>
        <BrandLaunchProvider>
          <RootNavigation />
        </BrandLaunchProvider>
      </AppProvider>
    </GestureHandlerRootView>
  );
}

function RootNavigation() {
  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={stackScreenOptions}>
        <Stack.Screen name="(auth)" options={filmScreenOptions} />
        <Stack.Screen name="(onboarding)" options={filmScreenOptions} />
      </Stack>
      <CelebrationHost />
      <DialogHost />
    </>
  );
}

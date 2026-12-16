import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { BrandLaunchProvider } from '@/src/brand';
import { AppProvider } from '@/src/state/app';
import { filmScreenOptions, stackScreenOptions } from '@/src/ui/stackOptions';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => undefined);
  }, []);
  return (
    <AppProvider>
      <BrandLaunchProvider>
        <RootNavigation />
      </BrandLaunchProvider>
    </AppProvider>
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
    </>
  );
}

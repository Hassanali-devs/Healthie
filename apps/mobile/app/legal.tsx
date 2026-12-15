import { Button, Screen, StackHeader, Title } from '@/src/ui/kit';
import { Text } from 'react-native';
import { useTheme } from '@/src/ui/theme';
import { router } from 'expo-router';

export default function Legal() {
  const theme = useTheme();
  return (
    <Screen footer={<Button label="Close" variant="soft" onPress={() => (router.canGoBack() ? router.back() : router.replace('/(auth)/welcome'))} />}>
      <StackHeader title="Legal" />
      <Title>Terms and privacy</Title>
      <Text style={{ color: theme.ink, fontSize: 16, lineHeight: 23 }}>
        FORMIQ is a fitness and nutrition log for adults. It is not a medical device and it does not diagnose, treat, or prescribe. Training and food numbers are estimates unless you confirm a measured entry.
      </Text>
      <Text style={{ color: theme.muted, fontSize: 16, lineHeight: 23, marginTop: 12 }}>
        In this build, your account, workouts, meals, and check-ins stay in a database on this device. Imported Apple Health or Health Connect records are not collected because those modules are not included. There is no advertising profile.
      </Text>
      <Text style={{ color: theme.muted, fontSize: 16, lineHeight: 23, marginTop: 12 }}>
        You can export or delete the local account from Privacy. A hosted account deletion service is not connected yet.
      </Text>
    </Screen>
  );
}

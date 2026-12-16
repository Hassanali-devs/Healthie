import { FlexHeaderLogo } from '@/src/brand';
import { Button, Screen, StackHeader, Title } from '@/src/ui/kit';
import { Text } from 'react-native';
import { useTheme } from '@/src/ui/theme';
import { router } from 'expo-router';

export default function Legal() {
  const theme = useTheme();
  return (
    <Screen footer={<Button label="Close" variant="soft" onPress={() => (router.canGoBack() ? router.back() : router.replace('/(auth)/welcome'))} />}>
      <StackHeader title="Legal" />
      <FlexHeaderLogo flush style={{ marginBottom: 10 }} />
      <Title>Terms and privacy</Title>
      <Text style={{ color: theme.ink, fontSize: 16, lineHeight: 23 }}>
        FLEX is a fitness and nutrition log for adults. It is not a medical device and it does not diagnose, treat, or prescribe. Training and food numbers are estimates unless you confirm a measured entry.
      </Text>
      <Text style={{ color: theme.muted, fontSize: 16, lineHeight: 23, marginTop: 12 }}>
        Your account, workouts, meals, and check-ins stay private on your phone. There is no advertising profile.
      </Text>
      <Text style={{ color: theme.muted, fontSize: 16, lineHeight: 23, marginTop: 12 }}>
        You can export or delete your account from Privacy.
      </Text>
    </Screen>
  );
}

import { router } from 'expo-router';
import { View } from 'react-native';
import { Note, Button, Screen, StackHeader, Title } from '@/src/ui/kit';
import { logMovementDay } from '@/src/gamification';
import { useApp } from '@/src/state/app';
import { todayISO } from '@/src/data/dates';

export default function Activity() {
  const { db, account } = useApp();
  return (
    <Screen
      footer={
        <View style={{ gap: 10 }}>
          <Button
            label="Log movement today"
            onPress={async () => {
              if (!db || !account) return;
              await logMovementDay(db, account.id, todayISO());
            }}
          />
          <Button label="Health connections" variant="soft" onPress={() => router.push('/settings/health')} />
        </View>
      }
    >
      <StackHeader title="Activity" />
      <Title>Today</Title>
      <Note
        title="No connected steps yet"
        body="Log accessible movement manually, or connect a health source. No fixed step targets are required for badges."
      />
    </Screen>
  );
}

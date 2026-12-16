import { View } from 'react-native';
import { FlexProLockup } from '@/src/brand';
import { Note, Screen, StackHeader } from '@/src/ui/kit';

export default function Subscribe() {
  return (
    <Screen>
      <StackHeader title="Membership" />
      <View accessible accessibilityRole="header" accessibilityLabel="FLEX PRO" style={{ alignItems: 'center', paddingTop: 20, paddingBottom: 12 }}>
        <FlexProLockup height={76} />
      </View>
      <Note title="Coming soon" body="Subscriptions aren’t available yet." />
    </Screen>
  );
}

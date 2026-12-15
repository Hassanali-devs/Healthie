import { Note, Screen, StackHeader, Title } from '@/src/ui/kit';

export default function Subscribe() {
  return (
    <Screen>
      <StackHeader title="FORMIQ Plus" />
      <Title subtitle="Logging, export, and deletion stay available without a subscription.">Plus</Title>
      <Note title="Store price unavailable" body="App Store and Google Play products are not configured. No purchase, restore, or renewal can be completed. A price is not shown because none was returned by a store." />
    </Screen>
  );
}

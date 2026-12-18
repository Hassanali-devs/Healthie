import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Image, Text, View } from 'react-native';
import { listSnaps, type SnapRow } from '@/src/data/db';
import { useApp } from '@/src/state/app';
import { Note, Screen, StackHeader } from '@/src/ui/kit';
import { PressScale } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';

export default function SnapsGallery() {
  const theme = useTheme();
  const { db, account } = useApp();
  const [snaps, setSnaps] = useState<SnapRow[]>([]);

  const load = useCallback(() => {
    if (!db || !account) return;
    listSnaps(db, account.id, 100).then(setSnaps);
  }, [db, account]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <Screen>
      <StackHeader title="Snaps" />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <Text style={{ color: theme.ink, fontSize: 28, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.6 }}>Media</Text>
        <PressScale
          accessibilityRole="button"
          onPress={() => router.push('/snap')}
          style={{
            backgroundColor: theme.primary,
            borderRadius: 999,
            paddingHorizontal: 14,
            paddingVertical: 10,
          }}
        >
          <Text style={{ color: theme.onPrimary, fontWeight: '800' }}>New snap</Text>
        </PressScale>
      </View>

      {snaps.length === 0 ? (
        <Note title="No snaps yet" body="Photograph a plate, product, or label. Every snap is saved here with the coach’s take." />
      ) : (
        <FlatList
          data={snaps}
          keyExtractor={(item) => item.id}
          numColumns={2}
          columnWrapperStyle={{ gap: 10 }}
          contentContainerStyle={{ gap: 10, paddingBottom: 40 }}
          renderItem={({ item }) => (
            <PressScale
              accessibilityRole="button"
              onPress={() => router.push(`/snaps/${item.id}`)}
              style={{ flex: 1, marginBottom: 4 }}
            >
              {item.localUri && item.localUri !== 'sample' ? (
                <Image
                  source={{ uri: item.localUri }}
                  style={{ height: 150, borderRadius: 18, backgroundColor: theme.card }}
                />
              ) : (
                <View style={{ height: 150, borderRadius: 18, backgroundColor: theme.card }} />
              )}
              <Text style={{ color: theme.ink, fontWeight: '700', marginTop: 6 }} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={{ color: theme.muted, fontSize: 12 }}>
                {item.localDate} · {item.verdict}
                {item.logged ? ' · logged' : ''}
              </Text>
            </PressScale>
          )}
        />
      )}
    </Screen>
  );
}

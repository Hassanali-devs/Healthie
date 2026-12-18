import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, ScrollView, Text, View } from 'react-native';
import type { SnapResult } from '@flex/contracts';
import { getSnap, type SnapRow } from '@/src/data/db';
import { undoSnapLog } from '@/src/data/snapActions';
import { useApp } from '@/src/state/app';
import { Button, Screen, StackHeader } from '@/src/ui/kit';
import { useTheme } from '@/src/ui/theme';

export default function SnapDetail() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, account, refresh } = useApp();
  const [snap, setSnap] = useState<SnapRow | null>(null);
  const [result, setResult] = useState<SnapResult | null>(null);

  useEffect(() => {
    if (!db || !account || !id) return;
    getSnap(db, account.id, id).then((row) => {
      setSnap(row);
      if (row) {
        try {
          setResult(JSON.parse(row.resultJson) as SnapResult);
        } catch {
          setResult(null);
        }
      }
    });
  }, [db, account, id]);

  if (!snap) {
    return (
      <Screen>
        <StackHeader title="Snap" />
        <Text style={{ color: theme.muted }}>Snap not found.</Text>
      </Screen>
    );
  }

  return (
    <Screen>
      <StackHeader title="Snap" />
      <ScrollView showsVerticalScrollIndicator={false}>
        {snap.localUri && snap.localUri !== 'sample' ? (
          <Image source={{ uri: snap.localUri }} style={{ height: 280, borderRadius: 24, marginBottom: 16 }} />
        ) : null}
        <Text style={{ color: theme.ink, fontSize: 28, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.6 }}>{snap.title}</Text>
        <Text style={{ color: theme.muted, marginTop: 6 }}>
          {snap.kind.replace(/_/g, ' ')} · {snap.verdict} · {snap.localDate}
          {snap.logged ? ' · logged' : ''}
        </Text>
        <Text style={{ color: theme.ink, marginTop: 16, lineHeight: 22 }}>{snap.coachRemark}</Text>
        {result?.items?.length ? (
          <View style={{ marginTop: 18, gap: 8 }}>
            {result.items.map((item) => (
              <View key={`${item.name}-${item.grams}`} style={{ backgroundColor: theme.card, borderRadius: 16, padding: 12 }}>
                <Text style={{ color: theme.ink, fontWeight: '700' }}>{item.name}</Text>
                <Text style={{ color: theme.muted, marginTop: 2 }}>~{Math.round(item.grams)} g</Text>
              </View>
            ))}
          </View>
        ) : null}
        {snap.logged ? (
          <View style={{ marginTop: 20 }}>
            <Button
              label="Undo diary log"
              onPress={async () => {
                if (!db || !account) return;
                await undoSnapLog(db, account.id, snap.id);
                await refresh();
                setSnap({ ...snap, logged: false });
              }}
            />
          </View>
        ) : (
          <View style={{ marginTop: 20 }}>
            <Button label="Open in Snap review" onPress={() => router.push('/snap')} />
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

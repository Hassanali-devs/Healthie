import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { AchievementBadge, type AchievementId } from '@/src/brand';
import { getAchievementView, type AchievementView } from '@/src/gamification';
import { useApp } from '@/src/state/app';
import { Card, Screen, StackHeader } from '@/src/ui/kit';
import { ProgressFill } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';

export default function AchievementDetail() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, account } = useApp();
  const [row, setRow] = useState<AchievementView | null | undefined>(undefined);

  useFocusEffect(
    useCallback(() => {
      if (!db || !account || !id) return;
      getAchievementView(db, account.id, String(id) as AchievementId).then((view) => setRow(view ?? null));
    }, [db, account, id]),
  );

  if (!row) {
    return (
      <Screen>
        <StackHeader title="Achievement" />
        <Text style={{ color: theme.muted }}>{row === null ? 'This achievement does not exist.' : 'Loading…'}</Text>
      </Screen>
    );
  }

  const ratio = Math.min(1, row.current / Math.max(row.target, 1));

  return (
    <Screen>
      <StackHeader title={row.title} />
      <View style={{ alignItems: 'center', marginBottom: 20 }}>
        <AchievementBadge id={row.id} unlocked={row.unlocked} size="detail" />
        <Text style={{ color: theme.primary, marginTop: 12, fontSize: 12, fontWeight: '800', letterSpacing: 1.1 }}>
          {row.category.toUpperCase()}
        </Text>
        <Text style={{ color: theme.ink, fontSize: 28, fontWeight: '900', fontStyle: 'italic', marginTop: 6 }}>{row.title}</Text>
        <Text style={{ color: theme.muted, marginTop: 8, textAlign: 'center', paddingHorizontal: 12 }}>{row.unlockRule}</Text>
      </View>

      <Card>
        <Text style={{ color: theme.ink, fontWeight: '700' }}>{row.progressLabel}</Text>
        <View style={{ height: 10, borderRadius: 999, backgroundColor: theme.cardMuted, marginTop: 12, overflow: 'hidden' }}>
          <ProgressFill ratio={ratio} color={theme.primary} height={10} />
        </View>
        {row.earnedAt ? (
          <Text style={{ color: theme.muted, marginTop: 12 }}>
            Earned {new Date(row.earnedAt).toLocaleDateString()}
          </Text>
        ) : (
          <Text style={{ color: theme.muted, marginTop: 12 }}>Keep going — progress updates from your real logs.</Text>
        )}
      </Card>
    </Screen>
  );
}

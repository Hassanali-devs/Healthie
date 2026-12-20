import { useLocalSearchParams, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, Text, View } from 'react-native';
import {
  enrollChallenge,
  getChallengeDef,
  leaveChallenge,
  listChallengeViews,
  pauseChallenge,
  refreshGamification,
  resumeChallenge,
  syncChallengeProgress,
  type ChallengeId,
  type ChallengeView,
} from '@/src/gamification';
import { useApp } from '@/src/state/app';
import { Button, Card, Screen, StackHeader } from '@/src/ui/kit';
import { ProgressFill } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';

export default function ChallengeDetail() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, account } = useApp();
  const [row, setRow] = useState<ChallengeView | null>(null);
  const challengeId = String(id) as ChallengeId;
  const def = getChallengeDef(challengeId);

  const load = useCallback(async () => {
    if (!db || !account) return;
    try {
      await syncChallengeProgress(db, account.id);
    } catch {
      // Detail still loads from local enrollments.
    }
    const rows = await listChallengeViews(db, account.id);
    setRow(rows.find((item) => item.id === challengeId) ?? null);
  }, [db, account, challengeId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (!def) {
    return (
      <Screen>
        <StackHeader title="Challenge" />
        <Text style={{ color: theme.muted }}>Unknown challenge.</Text>
      </Screen>
    );
  }

  const state = row?.enrollment?.state;
  const progress = row?.enrollment?.progress ?? 0;
  const ratio = Math.min(1, progress / Math.max(def.target, 1));
  const completed = state === 'completed';

  return (
    <Screen
      footer={
        <View style={{ gap: 10 }}>
          {!state || state === 'left' ? (
            <Button
              label="Join challenge"
              onPress={async () => {
                if (!db || !account) return;
                await enrollChallenge(db, account.id, challengeId);
                await refreshGamification(db, account.id);
                load();
              }}
            />
          ) : null}
          {state === 'active' ? (
            <Button
              label="Pause"
              variant="soft"
              onPress={async () => {
                if (!db || !account) return;
                await pauseChallenge(db, account.id, challengeId);
                load();
              }}
            />
          ) : null}
          {state === 'paused' ? (
            <Button
              label="Resume"
              onPress={async () => {
                if (!db || !account) return;
                await resumeChallenge(db, account.id, challengeId);
                load();
              }}
            />
          ) : null}
          {state === 'active' || state === 'paused' ? (
            <Button
              label="Leave"
              variant="light"
              onPress={async () => {
                if (!db || !account) return;
                await leaveChallenge(db, account.id, challengeId);
                load();
              }}
            />
          ) : null}
        </View>
      }
    >
      <StackHeader title={def.title} />

      <View style={{ alignItems: 'center', marginBottom: 18 }}>
        <View
          style={{
            width: 188,
            height: 188,
            borderRadius: 40,
            backgroundColor: theme.card,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: completed ? 2 : 0,
            borderColor: theme.primary,
          }}
        >
          {row?.badgeSource ? (
            <Image
              source={row.badgeSource}
              style={{ width: 160, height: 160, opacity: completed ? 1 : 0.9 }}
              resizeMode="contain"
              accessibilityLabel={`Reward badge ${def.rewardTitle}`}
            />
          ) : null}
        </View>
        <Text style={{ color: theme.primary, marginTop: 14, fontSize: 12, fontWeight: '800', letterSpacing: 1.2 }}>
          {completed ? 'BADGE EARNED' : 'YOU’LL EARN'}
        </Text>
        <Text style={{ color: theme.ink, fontSize: 28, fontWeight: '900', fontStyle: 'italic', marginTop: 6 }}>{def.rewardTitle}</Text>
      </View>

      <Card>
        <Text style={{ color: theme.ink, fontSize: 22, fontWeight: '900', fontStyle: 'italic' }}>{def.title}</Text>
        <Text style={{ color: theme.muted, marginTop: 10, lineHeight: 22 }}>{def.rule}</Text>
        <Text style={{ color: theme.primary, marginTop: 14, fontWeight: '700' }}>
          {row?.progressLabel ?? `0 / ${def.target} ${def.unit}`}
        </Text>
        <View style={{ height: 10, borderRadius: 999, backgroundColor: theme.cardMuted, marginTop: 12, overflow: 'hidden' }}>
          <ProgressFill ratio={ratio} color={theme.primary} height={10} />
        </View>
        <Text style={{ color: theme.muted, marginTop: 14, fontSize: 13, lineHeight: 18 }}>
          Finish this challenge to unlock the {def.rewardTitle} badge. Opt-in only — rest days count. No extreme targets or public rankings.
        </Text>
      </Card>
    </Screen>
  );
}

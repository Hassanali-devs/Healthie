import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Switch, Text, View } from 'react-native';
import {
  completeBehaviorGoal,
  getGamificationPrefs,
  getStreakSnapshot,
  saveGamificationPrefs,
  setStreakPaused,
  type GamificationPrefs,
  type StreakSnapshot,
} from '@/src/gamification';
import { todayISO } from '@/src/data/dates';
import { useApp } from '@/src/state/app';
import { Button, Card, Screen, StackHeader, Title } from '@/src/ui/kit';
import { useTheme } from '@/src/ui/theme';

function Row({
  label,
  detail,
  value,
  onChange,
}: {
  label: string;
  detail: string;
  value: boolean;
  onChange: (next: boolean) => void;
}) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ color: theme.ink, fontWeight: '700' }}>{label}</Text>
        <Text style={{ color: theme.muted, marginTop: 4, fontSize: 13 }}>{detail}</Text>
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: theme.primary, false: theme.cardMuted }} />
    </View>
  );
}

export default function GamificationSettings() {
  const theme = useTheme();
  const { db, account } = useApp();
  const [prefs, setPrefs] = useState<GamificationPrefs>({ celebrations: true, streaksVisible: true, challengesEnabled: true });
  const [streak, setStreak] = useState<StreakSnapshot | null>(null);

  const load = useCallback(() => {
    if (!db || !account) return;
    getGamificationPrefs(db, account.id).then(setPrefs);
    getStreakSnapshot(db, account.id).then(setStreak);
  }, [db, account]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function update(next: GamificationPrefs) {
    if (!db || !account) return;
    setPrefs(next);
    await saveGamificationPrefs(db, account.id, next);
  }

  return (
    <Screen>
      <StackHeader title="Achievements" />
      <Title subtitle="Local only. No leaderboards or ads use this data.">Gamification</Title>
      <Card>
        <Row
          label="Unlock celebrations"
          detail="Show a short confirm when a badge unlocks after a durable save."
          value={prefs.celebrations}
          onChange={(celebrations) => update({ ...prefs, celebrations })}
        />
        <Row
          label="Show streak on Today"
          detail="Never shames missed days. Missing data is unknown, not failure."
          value={prefs.streaksVisible}
          onChange={(streaksVisible) => update({ ...prefs, streaksVisible })}
        />
        <Row
          label="Challenges enabled"
          detail="Hide challenge entry points when off. Active enrollments stay paused-capable."
          value={prefs.challengesEnabled}
          onChange={(challengesEnabled) => update({ ...prefs, challengesEnabled })}
        />
      </Card>

      <Card index={1}>
        <Text style={{ color: theme.ink, fontWeight: '700' }}>Streak pause</Text>
        <Text style={{ color: theme.muted, marginTop: 6, lineHeight: 20 }}>
          Pause for travel or recovery. Current: {streak?.paused ? 'paused' : `${streak?.current ?? 0} days`} · best {streak?.longest ?? 0}.
        </Text>
        <View style={{ marginTop: 12 }}>
          <Switch
            value={!!streak?.paused}
            onValueChange={async (paused) => {
              if (!db || !account) return;
              await setStreakPaused(db, account.id, paused);
              load();
            }}
            trackColor={{ true: theme.primary, false: theme.cardMuted }}
          />
        </View>
      </Card>

      <Card index={2}>
        <Text style={{ color: theme.ink, fontWeight: '700' }}>Behavior goal</Text>
        <Text style={{ color: theme.muted, marginTop: 6, lineHeight: 20 }}>
          Log a non-weight, non-calorie habit goal you set for yourself (feeds Goal Crusher / Target Master).
        </Text>
        <View style={{ marginTop: 12 }}>
          <Button
            label="Mark habit goal complete"
            variant="soft"
            onPress={async () => {
              if (!db || !account) return;
              await completeBehaviorGoal(db, account.id, `habit:${todayISO()}`);
            }}
          />
        </View>
      </Card>
    </Screen>
  );
}

import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Switch, Text, View } from 'react-native';
import {
  completeBehaviorGoal,
  getGamificationPrefs,
  getStreakSnapshot,
  isBehaviorGoalDone,
  saveGamificationPrefs,
  setStreakPaused,
  type GamificationPrefs,
  type StreakSnapshot,
} from '@/src/gamification';
import { todayISO } from '@/src/data/dates';
import { sense } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { Button, Card, Screen, StackHeader, Title } from '@/src/ui/kit';
import { switchColors } from '@/src/ui/switchColors';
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
      <Switch value={value} onValueChange={onChange} {...switchColors(theme)} />
    </View>
  );
}

export default function GamificationSettings() {
  const theme = useTheme();
  const { db, account } = useApp();
  const [prefs, setPrefs] = useState<GamificationPrefs>({ celebrations: true, streaksVisible: true, challengesEnabled: true });
  const [streak, setStreak] = useState<StreakSnapshot | null>(null);

  const [habitDone, setHabitDone] = useState(false);

  const load = useCallback(() => {
    if (!db || !account) return;
    getGamificationPrefs(db, account.id).then(setPrefs);
    getStreakSnapshot(db, account.id).then(setStreak);
    isBehaviorGoalDone(db, account.id, `habit:${todayISO()}`).then(setHabitDone);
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
      <Title subtitle="Local only. No leaderboards or ads use this data.">Badges and streaks</Title>
      <Card>
        <Row
          label="Unlock celebrations"
          detail="Show a moment when you earn a badge."
          value={prefs.celebrations}
          onChange={(celebrations) => update({ ...prefs, celebrations })}
        />
        <Row
          label="Show streak on Today"
          detail="Your streak on Home. Missed days are never called out."
          value={prefs.streaksVisible}
          onChange={(streaksVisible) => update({ ...prefs, streaksVisible })}
        />
        <Row
          label="Challenges enabled"
          detail="Turn off to hide challenges. The ones you joined are kept."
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
            {...switchColors(theme)}
          />
        </View>
      </Card>

      <Card index={2}>
        <Text style={{ color: theme.ink, fontWeight: '700' }}>Habit goal</Text>
        <Text style={{ color: theme.muted, marginTop: 6, lineHeight: 20 }}>
          Kept a habit you set for yourself today? Mark it once a day. It counts toward Goal Crusher and Target Master.
        </Text>
        <View style={{ marginTop: 12 }}>
          <Button
            label={habitDone ? 'Done for today' : 'Mark habit goal complete'}
            variant="soft"
            disabled={habitDone}
            onPress={async () => {
              if (!db || !account) return;
              await completeBehaviorGoal(db, account.id, `habit:${todayISO()}`);
              void sense.play('success');
              load();
            }}
          />
        </View>
      </Card>
    </Screen>
  );
}

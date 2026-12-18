import { Text, View } from 'react-native';
import { AchievementBadge } from '../brand';
import { PressScale } from '../ui/motion';
import { useTheme } from '../ui/theme';
import type { AchievementView, StreakSnapshot } from './types';

type Props = {
  streak: StreakSnapshot;
  next: AchievementView | null;
  onPressAchievements: () => void;
  onPressChallenges: () => void;
  visible?: boolean;
};

export function StreakCard({ streak, next, onPressAchievements, onPressChallenges, visible = true }: Props) {
  const theme = useTheme();
  if (!visible) return null;

  return (
    <View
      style={{
        backgroundColor: theme.card,
        borderRadius: 28,
        padding: 16,
        marginBottom: 14,
        gap: 12,
      }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1.1 }}>STREAK</Text>
          <Text style={{ color: theme.ink, fontSize: 28, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.8, marginTop: 4 }}>
            {streak.paused ? 'Paused' : `${streak.current} day${streak.current === 1 ? '' : 's'}`}
          </Text>
          <Text style={{ color: theme.muted, marginTop: 4, fontSize: 13 }}>
            Best {streak.longest} · Level {streak.level} · {streak.xp} XP
          </Text>
        </View>
        <PressScale
          accessibilityRole="button"
          accessibilityLabel="Open challenges"
          onPress={onPressChallenges}
          style={{
            paddingHorizontal: 12,
            height: 36,
            borderRadius: 18,
            backgroundColor: theme.primarySoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 13 }}>Challenges</Text>
        </PressScale>
      </View>

      {next ? (
        <PressScale
          accessibilityRole="button"
          accessibilityLabel={`Next achievement ${next.title}, ${next.progressLabel}`}
          onPress={onPressAchievements}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
        >
          <AchievementBadge id={next.id} unlocked={false} size="compact" />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ color: theme.muted, fontSize: 11, fontWeight: '700' }}>NEXT UP</Text>
            <Text style={{ color: theme.ink, fontWeight: '700', fontSize: 16 }} numberOfLines={1}>
              {next.title}
            </Text>
            <Text style={{ color: theme.muted, fontSize: 13 }} numberOfLines={1}>
              {next.progressLabel}
            </Text>
          </View>
          <Text style={{ color: theme.primary, fontWeight: '700' }}>→</Text>
        </PressScale>
      ) : (
        <PressScale accessibilityRole="button" onPress={onPressAchievements}>
          <Text style={{ color: theme.primary, fontWeight: '700' }}>View all achievements →</Text>
        </PressScale>
      )}
    </View>
  );
}

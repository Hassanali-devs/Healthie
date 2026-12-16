import { Image, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { FLEX_IDENTITY } from './identity';
import { achievementAssets, type AchievementId } from './achievements';
import { useTheme } from '../ui/theme';

type Size = 'compact' | 'standard' | 'large' | 'detail' | 'unlock';

const SIZE_PT: Record<Size, number> = {
  compact: FLEX_IDENTITY.gamification.achievementTilePt.compact,
  standard: FLEX_IDENTITY.gamification.achievementTilePt.standard,
  large: FLEX_IDENTITY.gamification.achievementTilePt.large,
  detail: FLEX_IDENTITY.gamification.achievementDetailPt.min,
  unlock: FLEX_IDENTITY.gamification.unlockArtPt.min,
};

type Props = {
  id: AchievementId;
  unlocked?: boolean;
  title?: string;
  progressLabel?: string;
  size?: Size;
  style?: StyleProp<ViewStyle>;
};

/**
 * Achievement medal. Do not tint or stretch artwork; locked uses the muted PNG.
 */
export function AchievementBadge({
  id,
  unlocked = false,
  title,
  progressLabel,
  size = 'standard',
  style,
}: Props) {
  const theme = useTheme();
  const pt = SIZE_PT[size];
  const pair = achievementAssets[id];
  const source = unlocked ? pair.unlocked : pair.locked;
  const state = unlocked ? 'Unlocked' : 'Locked';

  return (
    <View
      style={[{ alignItems: 'center', gap: 8, maxWidth: pt + 24 }, style]}
      accessible
      accessibilityLabel={`${title ?? id}, ${state}${progressLabel ? `, ${progressLabel}` : ''}`}
    >
      <Image
        source={source}
        style={{ width: pt, height: pt }}
        resizeMode={FLEX_IDENTITY.gamification.resizeMode}
      />
      {title ? (
        <Text
          numberOfLines={2}
          style={{
            color: unlocked ? theme.ink : theme.muted,
            fontSize: 12,
            fontWeight: '700',
            textAlign: 'center',
          }}
        >
          {title}
        </Text>
      ) : null}
      {progressLabel ? (
        <Text numberOfLines={1} style={{ color: theme.muted, fontSize: 11, textAlign: 'center' }}>
          {progressLabel}
        </Text>
      ) : null}
    </View>
  );
}

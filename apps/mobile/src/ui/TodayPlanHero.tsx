import { Text, View, type ImageSourcePropType } from 'react-native';
import { Icon } from './kit';
import { LivingPhoto } from './media';
import { PressScale } from './motion';
import { useResponsive } from './responsive';
import { useTheme } from './theme';

export type TodayPlanHeroProps = {
  mode: 'training' | 'rest' | 'resume';
  title: string;
  detail: string;
  weekProgress?: string;
  minutes?: number;
  image: ImageSourcePropType;
  onPress: () => void;
};

/**
 * Home-screen priority block — today's plan / rest / resume must read first.
 */
export function TodayPlanHero({
  mode,
  title,
  detail,
  weekProgress,
  minutes,
  image,
  onPress,
}: TodayPlanHeroProps) {
  const theme = useTheme();
  const { isPhone, isTablet } = useResponsive();
  const height = isPhone ? 210 : isTablet ? 228 : 248;
  const accent = mode !== 'rest';
  const bg = accent ? theme.primary : theme.card;
  const titleColor = accent ? theme.onPrimary : theme.ink;
  const subColor = accent ? 'rgba(10,10,10,0.68)' : theme.muted;
  const chipBg = accent ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.08)';
  const chipColor = accent ? theme.onPrimary : theme.ink;
  const titleSize = isPhone ? 24 : isTablet ? 28 : 32;
  const eyebrow =
    mode === 'resume' ? 'IN PROGRESS' : mode === 'rest' ? 'REST DAY' : "TODAY'S PLAN";
  const cta =
    mode === 'resume' ? 'Resume session' : mode === 'rest' ? 'Browse workouts' : 'Start session';

  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={`${eyebrow}. ${title}. ${cta}`}
      onPress={onPress}
      style={{ marginBottom: 16, width: '100%' }}
    >
      <View
        style={{
          minHeight: height,
          height,
          borderRadius: 32,
          overflow: 'hidden',
          backgroundColor: bg,
          flexDirection: 'row',
          width: '100%',
          alignItems: 'stretch',
          borderWidth: mode === 'rest' ? 1 : 0,
          borderColor: 'rgba(255,255,255,0.08)',
        }}
      >
        <View
          style={{
            flex: 1.4,
            minWidth: 0,
            maxWidth: '64%',
            paddingTop: 16,
            paddingBottom: 16,
            paddingLeft: 18,
            paddingRight: 12,
            justifyContent: 'space-between',
          }}
        >
          <View style={{ gap: 8 }}>
            <Text
              style={{
                color: accent ? 'rgba(10,10,10,0.55)' : theme.primary,
                fontSize: 11,
                fontWeight: '800',
                letterSpacing: 1.2,
              }}
            >
              {eyebrow}
            </Text>
            {weekProgress || minutes != null ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {minutes != null && mode !== 'rest' ? (
                  <View style={{ backgroundColor: chipBg, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 }}>
                    <Text style={{ color: chipColor, fontWeight: '800', fontSize: 12 }}>{minutes} min</Text>
                  </View>
                ) : null}
                {weekProgress ? (
                  <View style={{ backgroundColor: chipBg, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 }}>
                    <Text style={{ color: chipColor, fontWeight: '700', fontSize: 12 }} numberOfLines={1}>
                      {weekProgress}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>

          <View style={{ minWidth: 0, width: '100%' }}>
            <Text
              numberOfLines={2}
              style={{
                color: titleColor,
                fontSize: titleSize,
                lineHeight: titleSize + 4,
                fontWeight: '800',
                letterSpacing: -0.8,
                width: '100%',
              }}
            >
              {title}
            </Text>
            <Text numberOfLines={2} style={{ color: subColor, marginTop: 6, fontSize: 13, lineHeight: 18, width: '100%' }}>
              {detail}
            </Text>
          </View>

          <View
            style={{
              alignSelf: 'flex-start',
              backgroundColor: accent ? 'rgba(0,0,0,0.18)' : theme.primary,
              paddingHorizontal: 14,
              paddingVertical: 10,
              borderRadius: 999,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              maxWidth: '100%',
            }}
          >
            <Icon name={mode === 'rest' ? 'explore' : 'train'} color={theme.onPrimary} size={16} />
            <Text style={{ color: theme.onPrimary, fontWeight: '800', fontSize: 13 }} numberOfLines={1}>
              {cta}
            </Text>
          </View>
        </View>

        <View
          style={{
            flex: 1,
            minWidth: 108,
            maxWidth: '38%',
            height: '100%',
            overflow: 'hidden',
            backgroundColor: accent ? 'rgba(0,0,0,0.08)' : theme.cardMuted,
          }}
        >
          <LivingPhoto source={image} style={{ width: '100%', height: '100%' }} intensity={mode === 'rest' ? 0.45 : 0.9} />
        </View>
      </View>
    </PressScale>
  );
}

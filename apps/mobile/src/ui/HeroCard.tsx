import type { ComponentProps, ReactNode } from 'react';
import { StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { Icon } from './kit';
import { LivingPhoto } from './media';
import { stillFocus } from '@/src/ui/stillFocus';
import { PressScale } from './motion';
import { useResponsive } from './responsive';
import { useTheme } from './theme';

type HeroCardProps = {
  title: string;
  subtitle: string;
  minutes: number;
  level?: string;
  levelIcon?: ComponentProps<typeof Icon>['name'];
  /** Leave out when no photo shows what the title says; the copy then takes the full width. */
  image?: ImageSourcePropType;
  onPress?: () => void;
  accent?: boolean;
};

/**
 * True split layout: text column + photo column.
 * Photo never overlays copy. Title wraps inside the green zone only.
 */
export function HeroCard({ title, subtitle, minutes, level, levelIcon = 'train', image, onPress, accent = true }: HeroCardProps) {
  const theme = useTheme();
  const { isPhone, isTablet } = useResponsive();
  const height = isPhone ? 196 : isTablet ? 216 : 236;
  const bg = accent ? theme.primary : theme.card;
  const titleColor = accent ? theme.onPrimary : theme.ink;
  const subColor = accent ? 'rgba(10,10,10,0.68)' : theme.muted;
  const chipBg = accent ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.08)';
  const chipColor = accent ? theme.onPrimary : theme.ink;
  const titleSize = isPhone ? 22 : isTablet ? 26 : 30;

  const body = (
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
      }}
    >
      <View
        style={{
          flex: 1.35,
          minWidth: 0,
          maxWidth: image ? '62%' : '100%',
          paddingTop: 14,
          paddingBottom: 14,
          paddingLeft: 16,
          paddingRight: 10,
          justifyContent: 'space-between',
        }}
      >
        <View style={{ alignSelf: 'flex-start', backgroundColor: chipBg, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 }}>
          <Text style={{ color: chipColor, fontWeight: '800', fontSize: 12 }}>{minutes} min</Text>
        </View>

        <View style={{ minWidth: 0, width: '100%' }}>
          <Text
            numberOfLines={3}
            style={{
              color: titleColor,
              fontSize: titleSize,
              lineHeight: titleSize + 5,
              fontWeight: '800',
              letterSpacing: -0.7,
              width: '100%',
            }}
          >
            {title}
          </Text>
          <Text numberOfLines={2} style={{ color: subColor, marginTop: 6, fontSize: 13, lineHeight: 18, width: '100%' }}>
            {subtitle}
          </Text>
        </View>

        {level ? (
          <View
            style={{
              alignSelf: 'flex-start',
              backgroundColor: chipBg,
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderRadius: 999,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              maxWidth: '100%',
            }}
          >
            <Icon name={levelIcon} color={chipColor} size={16} />
            <Text style={{ color: chipColor, fontWeight: '700', fontSize: 12 }} numberOfLines={1}>{level}</Text>
          </View>
        ) : (
          <View />
        )}
      </View>

      {image ? (
        <View
          style={{
            flex: 1,
            minWidth: 110,
            maxWidth: '40%',
            height: '100%',
            overflow: 'hidden',
            backgroundColor: accent ? 'rgba(0,0,0,0.08)' : theme.cardMuted,
          }}
        >
          <LivingPhoto source={image} style={{ width: '100%', height: '100%' }} intensity={0.85} />
        </View>
      ) : null}
    </View>
  );

  if (!onPress) {
    return <View style={{ marginBottom: 14, width: '100%' }}>{body}</View>;
  }

  return (
    <PressScale accessibilityRole="button" onPress={onPress} style={{ marginBottom: 14, width: '100%' }}>
      {body}
    </PressScale>
  );
}

export function RowProgramCard({
  title,
  subtitle,
  intensity,
  image,
  onPress,
  light,
}: {
  title: string;
  subtitle: string;
  intensity?: string;
  image: ImageSourcePropType;
  onPress: () => void;
  light?: boolean;
}) {
  const theme = useTheme();
  const { isPhone } = useResponsive();
  // Fixed height — minHeight + height:'100%' photo inside a flexGrow ScrollView
  // expands the card to fill the leftover viewport on iOS (giant blank gray|black slab).
  const height = isPhone ? 120 : 132;

  return (
    <PressScale accessibilityRole="button" onPress={onPress} style={{ marginBottom: 12, width: '100%' }}>
      <View
        style={{
          height,
          minHeight: height,
          borderRadius: 28,
          overflow: 'hidden',
          backgroundColor: light ? '#E8E8E8' : theme.card,
          flexDirection: 'row',
          width: '100%',
          alignItems: 'stretch',
        }}
      >
        <View style={{ flex: 1.4, minWidth: 0, maxWidth: '68%', padding: 16, justifyContent: 'center' }}>
          {intensity ? (
            <View
              style={{
                alignSelf: 'flex-start',
                backgroundColor: light ? '#0A0A0A' : theme.primary,
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: 999,
                marginBottom: 8,
                maxWidth: '100%',
              }}
            >
              <Text style={{ color: light ? '#FFFFFF' : theme.onPrimary, fontWeight: '800', fontSize: 11 }} numberOfLines={1}>
                {intensity}
              </Text>
            </View>
          ) : null}
          <Text numberOfLines={2} style={{ color: light ? '#0A0A0A' : theme.ink, fontSize: isPhone ? 17 : 19, fontWeight: '800', width: '100%' }}>
            {title}
          </Text>
          <Text numberOfLines={2} style={{ color: light ? '#555' : theme.muted, marginTop: 6, fontSize: 13, width: '100%' }}>
            {subtitle}
          </Text>
        </View>
        <View
          style={{
            flex: 1,
            minWidth: 96,
            maxWidth: '36%',
            height: '100%',
            overflow: 'hidden',
            backgroundColor: light ? '#D0D0D0' : theme.cardMuted,
          }}
        >
          <LivingPhoto source={image} style={StyleSheet.absoluteFill} intensity={0.55} focusY={stillFocus(image)} />
        </View>
      </View>
    </PressScale>
  );
}

export function HeroMetricPair({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12, width: '100%', marginBottom: 8 }}>
      <View style={{ flex: 1, minWidth: 0 }}>{left}</View>
      <View style={{ flex: 1, minWidth: 0 }}>{right}</View>
    </View>
  );
}

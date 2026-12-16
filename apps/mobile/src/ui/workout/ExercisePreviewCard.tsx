import type { Exercise } from '@flex/fitness-engine';
import { Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { LivingPhoto } from '../media';
import { PressScale, StaggerItem } from '../motion';
import { exerciseStill } from '../photos';
import { useResponsive } from '../responsive';
import { useTheme } from '../theme';

type ExercisePreviewCardProps = {
  exercise: Exercise;
  index?: number;
  detail?: string;
  /** Profile sex — picks the matching FLEX athlete still. */
  sex?: 'female' | 'male' | null;
  onPress: () => void;
};

/**
 * Illustrated exercise row — movement still on the right, copy never overlays the photo.
 */
export function ExercisePreviewCard({ exercise, index = 0, detail, sex, onPress }: ExercisePreviewCardProps) {
  const theme = useTheme();
  const { isPhone } = useResponsive();
  const height = isPhone ? 118 : 128;
  const titleSize = isPhone ? 16 : 18;
  const meta =
    detail ??
    `${exercise.sets} sets · ${exercise.repLow}–${exercise.repHigh} ${exercise.measure}`;

  return (
    <StaggerItem index={index} style={{ marginBottom: 12, width: '100%' }}>
      <PressScale
        accessibilityRole="button"
        accessibilityLabel={`${exercise.name}. ${meta}. Instructions`}
        onPress={onPress}
        style={{ width: '100%' }}
      >
        <View
          style={{
            minHeight: height,
            height,
            borderRadius: 28,
            overflow: 'hidden',
            backgroundColor: theme.card,
            flexDirection: 'row',
            width: '100%',
            alignItems: 'stretch',
          }}
        >
          <View
            style={{
              flex: 1.45,
              minWidth: 0,
              maxWidth: '66%',
              paddingVertical: 14,
              paddingLeft: 16,
              paddingRight: 12,
              justifyContent: 'space-between',
            }}
          >
            <View style={{ minWidth: 0, width: '100%' }}>
              <Text
                numberOfLines={2}
                style={{
                  color: theme.ink,
                  fontSize: titleSize,
                  lineHeight: titleSize + 4,
                  fontWeight: '800',
                  letterSpacing: -0.3,
                  width: '100%',
                }}
              >
                {exercise.name}
              </Text>
              <Text numberOfLines={2} style={{ color: theme.muted, marginTop: 5, fontSize: 13, lineHeight: 17, width: '100%' }}>
                {meta}
              </Text>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, width: '100%' }}>
              <View
                style={{
                  flexShrink: 1,
                  backgroundColor: 'rgba(255,255,255,0.06)',
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: 999,
                  maxWidth: '52%',
                }}
              >
                <Text style={{ color: theme.ink, fontWeight: '700', fontSize: 11 }} numberOfLines={1}>
                  {exercise.primaryMuscle}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 0 }}>
                <Text style={{ color: theme.primary, fontWeight: '800', fontSize: 13 }}>Instructions</Text>
                <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
                  <Path d="m9 5 7 7-7 7" stroke={theme.primary} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
                </Svg>
              </View>
            </View>
          </View>

          <View
            style={{
              flex: 1,
              minWidth: 104,
              maxWidth: '38%',
              height: '100%',
              overflow: 'hidden',
              backgroundColor: theme.cardMuted,
            }}
          >
            <LivingPhoto
              source={exerciseStill(exercise.id, exercise.primaryMuscle, exercise.pattern, sex)}
              style={{ width: '100%', height: '100%' }}
              intensity={0.55}
              delay={index * 90}
              drift={(index % 2 === 0 ? 1 : -1) as 1 | -1}
            />
          </View>
        </View>
      </PressScale>
    </StaggerItem>
  );
}

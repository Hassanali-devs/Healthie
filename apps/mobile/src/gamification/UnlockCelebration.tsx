import { useEffect } from 'react';
import { Modal, Text, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { AchievementBadge } from '../brand';
import type { UnlockResult } from './types';
import { Button } from '../ui/kit';
import { useTheme } from '../ui/theme';
import { playSense } from '../sense/play';

type Props = {
  unlocks: UnlockResult[];
  visible: boolean;
  onDismiss: () => void;
};

export function UnlockCelebration({ unlocks, visible, onDismiss }: Props) {
  const theme = useTheme();
  const reduce = useReducedMotion();
  const first = unlocks[0];

  useEffect(() => {
    if (visible && first) void playSense('success');
  }, [visible, first]);

  if (!first) return null;

  return (
    <Modal visible={visible} transparent animationType={reduce ? 'none' : 'fade'} onRequestClose={onDismiss}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <View
          style={{
            width: '100%',
            maxWidth: 360,
            borderRadius: 28,
            backgroundColor: theme.card,
            padding: 24,
            alignItems: 'center',
            gap: 12,
          }}
          accessibilityViewIsModal
          accessibilityLabel={`Achievement unlocked: ${first.title}`}
        >
          <Text style={{ color: theme.primary, fontSize: 12, fontWeight: '800', letterSpacing: 1.2 }}>UNLOCKED</Text>
          <AchievementBadge id={first.id} unlocked size="unlock" />
          <Text style={{ color: theme.ink, fontSize: 24, fontWeight: '900', fontStyle: 'italic', textAlign: 'center' }}>{first.title}</Text>
          {unlocks.length > 1 ? (
            <Text style={{ color: theme.muted, textAlign: 'center' }}>
              +{unlocks.length - 1} more {unlocks.length === 2 ? 'badge' : 'badges'}
            </Text>
          ) : null}
          <View style={{ width: '100%', marginTop: 8 }}>
            <Button label="Nice" onPress={onDismiss} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

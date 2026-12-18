import type { GuidanceCard } from '@flex/fitness-engine';
import { router } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { PressScale, StaggerItem } from './motion';
import { useTheme } from './theme';

export function GuidanceRail({ cards, title = 'For you today' }: { cards: GuidanceCard[]; title?: string }) {
  const theme = useTheme();
  if (!cards.length) return null;

  return (
    <StaggerItem index={1} style={{ marginBottom: 8, width: '100%' }}>
      <Text style={{ color: theme.ink, fontSize: 20, fontWeight: '900', fontStyle: 'italic', marginBottom: 12 }}>{title}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ width: '100%' }} contentContainerStyle={{ gap: 12, paddingRight: 8 }}>
        {cards.map((card) => {
          const bg = card.tone === 'primary' ? theme.primary : card.tone === 'caution' ? theme.primarySoft : theme.card;
          const titleColor = card.tone === 'primary' ? theme.onPrimary : theme.ink;
          const bodyColor = card.tone === 'primary' ? 'rgba(10,10,10,0.7)' : theme.muted;
          const actionColor = card.tone === 'primary' ? theme.onPrimary : theme.primary;
          return (
            <PressScale
              key={card.id}
              accessibilityRole="button"
              accessibilityLabel={`${card.title}. ${card.actionLabel}`}
              onPress={() => router.push(card.href as never)}
              style={{
                width: 248,
                minHeight: 168,
                borderRadius: 28,
                padding: 16,
                backgroundColor: bg,
                justifyContent: 'space-between',
                borderWidth: card.tone === 'soft' ? 1 : 0,
                borderColor: 'rgba(255,255,255,0.06)',
              }}
            >
              <View>
                <Text style={{ color: card.tone === 'primary' ? 'rgba(10,10,10,0.55)' : theme.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1.1 }}>
                  {card.eyebrow.toUpperCase()}
                </Text>
                <Text style={{ color: titleColor, fontSize: 20, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.5, marginTop: 8 }}>{card.title}</Text>
                <Text style={{ color: bodyColor, marginTop: 6, fontSize: 13, lineHeight: 18 }} numberOfLines={3}>
                  {card.body}
                </Text>
              </View>
              <Text style={{ color: actionColor, fontWeight: '800', marginTop: 14 }}>{card.actionLabel} ›</Text>
            </PressScale>
          );
        })}
      </ScrollView>
    </StaggerItem>
  );
}

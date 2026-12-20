import { memo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { VOICE_PLACEHOLDER, type ChatRow } from '@/src/data/coachChat';
import { cine } from '@/src/run/components/Cinematic';
import { enterUp } from '@/src/ui/motion';
import { cardPhoto } from './cardPhoto';
import { ProposalActionCard, type CardLooks } from './ProposalActionCard';
import { VoiceNoteBubble } from './VoiceNoteBubble';

const LOADED_AT = Date.now();
const arrived = new Set<string>();

/** Only a message that has just come in slides in. Scrolling back to it later doesn't play that again. */
function justArrived(id: string, createdAt: string): boolean {
  if (arrived.has(id) || new Date(createdAt).getTime() < Math.max(LOADED_AT, Date.now() - 60_000)) return false;
  arrived.add(id);
  return true;
}

export const ChatMessage = memo(function ChatMessage({
  row,
  looks,
  problems,
  onTap,
  onUndo,
}: {
  row: ChatRow;
  looks: CardLooks;
  problems: Record<string, string>;
  onTap: (messageId: string, cardId: string) => void;
  onUndo: (messageId: string, cardId: string) => void;
}) {
  const { message, day, last, time } = row;
  const [isNew] = useState(() => justArrived(message.id, message.createdAt));
  const mine = message.role === 'user';
  const cards = message.meta?.cards ?? [];
  // Two cards about the same session or the same scale would show the same photo twice. The later one goes without.
  const shown = new Set<unknown>();
  const bare = cards.map((card) => {
    const source = card.status === 'open' ? cardPhoto(card, looks)?.source : undefined;
    if (source === undefined) return false;
    if (shown.has(source)) return true;
    shown.add(source);
    return false;
  });

  return (
    <View style={last ? styles.gap : styles.tight}>
      {day ? <Text accessibilityRole="header" style={styles.day}>{day}</Text> : null}
      <Animated.View entering={isNew ? enterUp() : undefined} style={mine ? styles.mine : styles.theirs}>
        <View style={[styles.bubble, mine ? styles.mineBubble : styles.theirsBubble, last && (mine ? styles.mineTail : styles.theirsTail)]}>
          {message.kind === 'voice' && message.audioUri ? (
            <VoiceNoteBubble
              uri={message.audioUri}
              durationMs={message.durationMs}
              transcript={message.body === VOICE_PLACEHOLDER ? undefined : message.body}
              mine={mine}
            />
          ) : (
            <Text selectable style={[styles.text, mine && styles.mineText]}>{message.body}</Text>
          )}
        </View>
        {last ? <Text style={styles.time}>{time}</Text> : null}
      </Animated.View>
      {cards.map((card, index) => (
        <Animated.View key={card.id} entering={isNew ? enterUp(2) : undefined} style={styles.card}>
          <ProposalActionCard
            card={card}
            looks={looks}
            bare={bare[index]}
            problem={problems[`${message.id}:${card.id}`]}
            onPress={() => onTap(message.id, card.id)}
            onUndo={() => onUndo(message.id, card.id)}
          />
        </Animated.View>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  tight: { paddingBottom: 3 },
  gap: { paddingBottom: 14 },
  day: { color: cine.muted, fontSize: 13, fontWeight: '700', textAlign: 'center', paddingTop: 10, paddingBottom: 14 },
  mine: { alignSelf: 'flex-end', alignItems: 'flex-end', maxWidth: '82%' },
  theirs: { alignSelf: 'flex-start', alignItems: 'flex-start', maxWidth: '86%' },
  bubble: { borderRadius: 22, paddingHorizontal: 15, paddingVertical: 10 },
  mineBubble: { backgroundColor: cine.lime },
  theirsBubble: { backgroundColor: '#1B2021' },
  mineTail: { borderBottomRightRadius: 6 },
  theirsTail: { borderBottomLeftRadius: 6 },
  text: { color: cine.ink, fontSize: 16, lineHeight: 22 },
  mineText: { color: '#050708' },
  time: { color: cine.muted, fontSize: 12, marginTop: 4, marginHorizontal: 6 },
  card: { width: '100%', maxWidth: 420, marginTop: 8 },
});

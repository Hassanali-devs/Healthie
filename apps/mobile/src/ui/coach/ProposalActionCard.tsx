import type { UnitPrefs, WeeklyPlan } from '@flex/fitness-engine';
import { useId, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { viewCard, type CoachCard } from '@/src/data/coachChat';
import { cine, Fade } from '@/src/run/components/Cinematic';
import { PressScale } from '@/src/ui/motion';
import type { AthleteSex } from '@/src/ui/photos';
import { cardPhoto, type CardPhoto } from './cardPhoto';

const BASE = '#0B1011';

/** What the cards need to know about the person to be written and pictured right. */
export type CardLooks = { units: UnitPrefs; hideCalories: boolean; sex?: AthleteSex | null; plan: WeeklyPlan | null };

/** Something the coach offers to do. Nothing happens until it's tapped, and what was done can be taken back. */
export function ProposalActionCard({
  card,
  looks,
  bare = false,
  problem,
  onPress,
  onUndo,
}: {
  card: CoachCard;
  looks: CardLooks;
  /** Leave the photo out, because a card above already shows it. */
  bare?: boolean;
  /** Why the last tap didn't work. */
  problem?: string;
  onPress: () => void;
  onUndo: () => void;
}) {
  const view = viewCard(card, looks);
  if (!view) return null;

  if (card.status === 'done') {
    return (
      <View>
        <View style={styles.done}>
          <Tick />
          <Text style={styles.doneText}>{view.done}</Text>
          {card.undo ? (
            <PressScale accessibilityRole="button" accessibilityLabel={`Undo: ${view.done}`} hitSlop={8} onPress={onUndo} style={styles.undo}>
              <Text style={styles.undoText}>Undo</Text>
            </PressScale>
          ) : null}
        </View>
        <Problem text={problem} />
      </View>
    );
  }

  if (card.status === 'declined') {
    return (
      <View>
        <PressScale accessibilityRole="button" accessibilityHint="Opens it again" onPress={onPress} style={styles.done}>
          <Text style={[styles.doneText, styles.declined]}>You kept it as it was: {lowerFirst(view.title)}</Text>
        </PressScale>
        <Problem text={problem} />
      </View>
    );
  }

  const photo = bare ? null : cardPhoto(card, looks);
  const face = (
    <>
      {photo ? <Photo photo={photo} /> : null}
      <View style={[styles.copy, photo && styles.beside]}>
        <Text style={styles.title}>{keepTimeTogether(view.title)}</Text>
        {view.lines.map((line, index) => (
          <Text key={`${index}${line}`} style={styles.line}>{line}</Text>
        ))}
      </View>
    </>
  );
  const button = <Text style={styles.buttonText}>{view.cta}</Text>;

  return (
    <View>
      {view.kind === 'log' || view.kind === 'reminder' ? (
        // Only the button does it, so a thumb scrolling past can't write in someone's diary.
        <View style={styles.card}>
          {face}
          <PressScale accessibilityRole="button" accessibilityLabel={`${view.cta}: ${view.title}`} sense="commit" onPress={onPress} style={styles.button}>
            {button}
          </PressScale>
        </View>
      ) : (
        <PressScale accessibilityRole="button" accessibilityLabel={`${view.title}. ${view.lines.join('. ')}`} onPress={onPress} style={styles.card}>
          {face}
          <View style={styles.button}>{button}</View>
        </PressScale>
      )}
      <Problem text={problem} />
    </View>
  );
}

/** "9:30 pm" never breaks across two lines. */
function keepTimeTogether(text: string): string {
  return text.replace(/(\d) (am|pm)\b/g, '$1\u00a0$2');
}

function Problem({ text }: { text?: string }) {
  return text ? <Text accessibilityLiveRegion="polite" style={styles.problem}>{text}</Text> : null;
}

/** The photo holds the right side of the card and melts into it on the way to the words. */
function Photo({ photo }: { photo: CardPhoto }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);
  return (
    <View pointerEvents="none" onLayout={(event) => setBox(event.nativeEvent.layout)} style={styles.photo}>
      {box ? <CroppedPhoto photo={photo} width={box.width} height={box.height} /> : null}
      <Fade id={`${id}Side`} direction="horizontal" stops={[[0, BASE, 1], [0.16, BASE, 0.82], [0.5, BASE, 0.18], [0.72, BASE, 0]]} />
    </View>
  );
}

export function CroppedPhoto({ photo, width, height }: { photo: CardPhoto; width: number; height: number }) {
  const { source, aspect, x, y, zoom } = photo;
  const imageWidth = Math.max(width, height * aspect) * zoom;
  const imageHeight = imageWidth / aspect;
  return (
    <Image
      source={source}
      resizeMode="cover"
      accessibilityIgnoresInvertColors
      style={{ position: 'absolute', width: imageWidth, height: imageHeight, left: (width - imageWidth) * x, top: (height - imageHeight) * y }}
    />
  );
}

function Tick() {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24">
      <Path d="m5 12.5 4.5 4.5L19 7.5" stroke={cine.lime} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

const styles = StyleSheet.create({
  card: {
    minHeight: 132,
    padding: 16,
    borderRadius: 26,
    overflow: 'hidden',
    backgroundColor: BASE,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  photo: { position: 'absolute', top: 0, right: 0, bottom: 0, width: '52%', overflow: 'hidden' },
  copy: { flexGrow: 1 },
  beside: { paddingRight: '38%' },
  title: { color: cine.ink, fontSize: 19, lineHeight: 24, fontWeight: '900', letterSpacing: -0.4 },
  line: { color: cine.soft, fontSize: 14, lineHeight: 20, marginTop: 3 },
  button: {
    alignSelf: 'flex-start',
    minHeight: 44,
    marginTop: 14,
    paddingHorizontal: 20,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: cine.lime,
  },
  buttonText: { color: '#050708', fontSize: 15, fontWeight: '900' },
  done: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingLeft: 16,
    paddingRight: 6,
    borderRadius: 23,
    backgroundColor: BASE,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  doneText: { flex: 1, color: cine.ink, fontSize: 15, lineHeight: 20, fontWeight: '700', paddingVertical: 11 },
  declined: { color: cine.soft, fontWeight: '600', paddingRight: 10 },
  undo: { minHeight: 44, paddingHorizontal: 14, justifyContent: 'center' },
  undoText: { color: cine.lime, fontSize: 15, fontWeight: '800' },
  problem: { color: cine.amber, fontSize: 14, lineHeight: 20, fontWeight: '600', marginTop: 6, paddingHorizontal: 6 },
});

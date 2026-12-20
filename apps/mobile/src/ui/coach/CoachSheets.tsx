import type { WeeklyPlan } from '@flex/fitness-engine';
import { router } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Switch, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { reminderWhen, type CoachReminder } from '@/src/data/coachChat';
import { isToldToCoach } from '@/src/data/coachMemory';
import { cancelCoachReminder, listCoachReminders } from '@/src/data/coachReminders';
import { todayISO } from '@/src/data/dates';
import { deleteCoachMemoryByKey, listCoachMemories, type CoachMemoryRow } from '@/src/data/db';
import { INTAKE_BRIEF_KEY } from '@/src/data/intakeBrief';
import { cine, Fade } from '@/src/run/components/Cinematic';
import { useApp } from '@/src/state/app';
import { mealStill } from '@/src/ui/food/mealStills';
import { PressScale } from '@/src/ui/motion';
import type { AthleteSex } from '@/src/ui/photos';
import { useResponsive } from '@/src/ui/responsive';
import { switchColors } from '@/src/ui/switchColors';
import { useTheme } from '@/src/ui/theme';
import { bodyPhoto, sessionPhoto, type CardPhoto } from './cardPhoto';
import { CroppedPhoto } from './ProposalActionCard';

const BASE = '#06090A';

function Sheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.scrim}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={StyleSheet.absoluteFill} />
        <View style={[styles.sheet, { maxHeight: height * 0.84 }]}>
          <View style={styles.head}>
            <Text accessibilityRole="header" style={styles.title}>{title}</Text>
            <PressScale accessibilityRole="button" onPress={onClose} hitSlop={8} style={styles.close}>
              <Text style={styles.closeText}>Done</Text>
            </PressScale>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 8 }}>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/** The places someone is most likely to want from the middle of a chat. */
export function ShortcutsSheet({ open, onClose, onMemory, sex, plan }: { open: boolean; onClose: () => void; onMemory: () => void; sex?: AthleteSex | null; plan: WeeklyPlan | null }) {
  const { isPhone } = useResponsive();
  // Measured, so two tiles always fit side by side whatever the sheet's padding and border take.
  const [row, setRow] = useState(0);
  const tile = { width: Math.floor((row - 10) / 2), height: isPhone ? 112 : 136 };
  const dish = (id: string): CardPhoto => {
    const { source, aspect, focusY } = mealStill(id);
    return { source, aspect, x: 0.5, y: focusY, zoom: 1 };
  };
  const tiles: { label: string; photo: CardPhoto; href?: string }[] = [
    { label: 'Send a report', photo: bodyPhoto('stage_health', sex), href: '/coach/report' },
    { label: 'Snap a meal', photo: dish('chickpea-salad'), href: '/snap' },
    { label: 'Diet plan', photo: bodyPhoto('stage_eating', sex), href: '/nutrition/meal-plan' },
    { label: 'Train', photo: sessionPhoto(plan?.days.find((day) => day.kind === 'training'), sex), href: '/(tabs)/train' },
    { label: 'Recovery', photo: bodyPhoto('stage_rest', sex), href: '/recovery' },
    { label: 'Meds', photo: bodyPhoto('stage_meds', sex), href: '/health/meds' },
    { label: 'Health data', photo: bodyPhoto('stage_connect', sex), href: '/settings/health' },
    { label: 'Your snaps', photo: dish('lentil-bowl'), href: '/snaps' },
    { label: 'What I remember', photo: bodyPhoto('stage_timeline', sex) },
  ];
  return (
    <Sheet open={open} title="Shortcuts" onClose={onClose}>
      <View style={styles.tiles} onLayout={(event) => setRow(event.nativeEvent.layout.width)}>
        {row > 0 && tiles.map(({ label, photo, href }) => (
          <PressScale
            key={label}
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={() => {
              onClose();
              if (href) router.push(href as never);
              else onMemory();
            }}
            style={[styles.tile, tile]}
          >
            <CroppedPhoto photo={photo} {...tile} />
            <Fade id={`tile${label.replace(/\W/g, '')}`} stops={[[0, BASE, 0], [0.4, BASE, 0.05], [0.78, BASE, 0.82], [1, BASE, 0.96]]} />
            <Text style={styles.tileLabel}>{label}</Text>
          </PressScale>
        ))}
      </View>
    </Sheet>
  );
}

type Saved = { notes: CoachMemoryRow[]; reminders: CoachReminder[] };

/** What they've told their coach, the reminders it set, and whether it may use the AI. All of it can be taken back here. */
export function MemorySheet({ open, onClose, allowed, onDecide }: { open: boolean; onClose: () => void; allowed: boolean; onDecide: (allowed: boolean) => void }) {
  const theme = useTheme();
  const { db, account } = useApp();
  const userId = account?.id;
  const [{ notes, reminders }, setSaved] = useState<Saved>({ notes: [], reminders: [] });

  const read = useCallback(async (): Promise<Saved> => {
    if (!db || !userId) return { notes: [], reminders: [] };
    const [memories, reminders] = await Promise.all([listCoachMemories(db, userId, 200), listCoachReminders(userId)]);
    return { notes: memories.filter((row) => isToldToCoach(row) || row.key === INTAKE_BRIEF_KEY), reminders };
  }, [db, userId]);

  useEffect(() => {
    if (!open) return;
    let closed = false;
    void read().then((next) => {
      if (!closed) setSaved(next);
    });
    return () => {
      closed = true;
    };
  }, [open, read]);

  async function drop(task: Promise<void>) {
    await task;
    setSaved(await read());
  }

  return (
    <Sheet open={open} title="What your coach remembers" onClose={onClose}>
      <Text style={styles.lead}>On top of your profile, your plans and what you log.</Text>
      {notes.length ? (
        <View style={styles.box}>
          {notes.map((note, index) => (
            <Line
              key={note.id}
              first={index === 0}
              text={sentence(note.value)}
              detail={note.key === INTAKE_BRIEF_KEY ? 'Your note from when you signed up' : undefined}
              action="Forget"
              onPress={() => {
                if (db && userId) void drop(deleteCoachMemoryByKey(db, userId, note.key));
              }}
            />
          ))}
        </View>
      ) : (
        <Text style={styles.empty}>Nothing yet. Tell your coach anything worth keeping, like when you train or a food you can’t stand.</Text>
      )}

      {reminders.length ? (
        <>
          <Text accessibilityRole="header" style={styles.heading}>Reminders</Text>
          <View style={styles.box}>
            {reminders.map((reminder, index) => (
              <Line
                key={reminder.id}
                first={index === 0}
                text={reminder.text}
                detail={reminderWhen(reminder, todayISO())}
                action="Remove"
                onPress={() => void drop(cancelCoachReminder(reminder.id))}
              />
            ))}
          </View>
        </>
      ) : null}

      <Text accessibilityRole="header" style={styles.heading}>AI answers</Text>
      <View style={[styles.box, styles.row]}>
        <Text style={[styles.detail, styles.grow]}>
          Sends your messages and your coach’s notes on you to Anthropic, or to OpenAI if Anthropic can’t be reached. Without it you get basic answers from this phone.
        </Text>
        <Switch accessibilityLabel="AI answers" {...switchColors(theme)} value={allowed} onValueChange={onDecide} />
      </View>
    </Sheet>
  );
}

function Line({ text, detail, action, first, onPress }: { text: string; detail?: string; action: string; first: boolean; onPress: () => void }) {
  return (
    <View style={[styles.row, !first && styles.rule]}>
      <View style={styles.grow}>
        <Text style={styles.text}>{text}</Text>
        {detail ? <Text style={styles.detail}>{detail}</Text> : null}
      </View>
      <PressScale accessibilityRole="button" accessibilityLabel={`${action}: ${text}`} onPress={onPress} style={styles.action}>
        <Text style={styles.actionText}>{action}</Text>
      </PressScale>
    </View>
  );
}

function sentence(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const styles = StyleSheet.create({
  scrim: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.62)' },
  sheet: {
    width: '100%',
    maxWidth: 620,
    paddingHorizontal: 20,
    paddingTop: 18,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    backgroundColor: '#0B1011',
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  title: { flex: 1, color: cine.ink, fontSize: 25, lineHeight: 30, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.8 },
  close: { minHeight: 44, justifyContent: 'center', paddingLeft: 12 },
  closeText: { color: cine.lime, fontSize: 17, fontWeight: '800' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { borderRadius: 24, overflow: 'hidden', justifyContent: 'flex-end', padding: 14, backgroundColor: BASE, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  tileLabel: { color: cine.ink, fontSize: 17, fontWeight: '900', letterSpacing: -0.3 },
  lead: { color: cine.soft, fontSize: 15, lineHeight: 21, marginBottom: 14 },
  empty: { color: cine.ink, fontSize: 16, lineHeight: 23 },
  heading: { color: cine.ink, fontSize: 19, fontWeight: '900', letterSpacing: -0.4, marginTop: 24, marginBottom: 10 },
  box: { borderRadius: 24, paddingHorizontal: 16, backgroundColor: BASE, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.16)' },
  grow: { flex: 1, minWidth: 0 },
  text: { color: cine.ink, fontSize: 16, lineHeight: 22, fontWeight: '600' },
  detail: { color: cine.soft, fontSize: 14, lineHeight: 20 },
  action: { minHeight: 44, justifyContent: 'center', paddingLeft: 8 },
  actionText: { color: cine.lime, fontSize: 15, fontWeight: '800' },
});

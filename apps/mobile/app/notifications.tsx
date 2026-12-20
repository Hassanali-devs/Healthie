import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { achievementAssets } from '@/src/brand';
import { formatLongDate, todayISO } from '@/src/data/dates';
import { listInbox, markInboxSeen, type InboxItem } from '@/src/data/inbox';
import { RequireMember } from '@/src/state/guard';
import { useApp } from '@/src/state/app';
import { MetricGlyph, SectionHeader, act } from '@/src/ui/activity/primitives';
import { Stage, leaveStage } from '@/src/ui/cinematic';
import { PressScale } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';

const CHAPTERS = [{ id: 'notifications', label: 'Notifications' }];

function dayLabel(localDate: string): string {
  if (localDate === todayISO()) return 'Today';
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  return localDate === todayISO(yesterday) ? 'Yesterday' : formatLongDate(localDate);
}

function byDay(items: InboxItem[]): { localDate: string; items: InboxItem[] }[] {
  const days: { localDate: string; items: InboxItem[] }[] = [];
  for (const item of items) {
    const last = days[days.length - 1];
    if (last?.localDate === item.localDate) last.items.push(item);
    else days.push({ localDate: item.localDate, items: [item] });
  }
  return days;
}

function headline(items: InboxItem[] | null): { title: string; subtitle?: string } {
  if (!items) return { title: 'Your *notifications*' };
  if (!items.length) return { title: 'All *quiet* here.', subtitle: 'Reminders and new badges land here.' };
  const fresh = items.filter((item) => item.unread).length;
  if (!fresh) return { title: 'You’re all *caught up.*' };
  return { title: `*${fresh}* new for you` };
}

export default function Notifications() {
  return (
    <RequireMember>
      <Inbox />
    </RequireMember>
  );
}

function Inbox() {
  const { db, account, profile } = useApp();
  const [items, setItems] = useState<InboxItem[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!db || !account) return undefined;
      let live = true;
      void (async () => {
        const now = new Date();
        const next = await listInbox(db, account.id, now);
        if (!live) return;
        setItems(next);
        // Clears the bell's dot; the rows keep theirs for this visit.
        await markInboxSeen(db, account.id, now);
      })().catch(() => { if (live) setItems((current) => current ?? []); });
      return () => { live = false; };
    }, [db, account]),
  );

  const copy = headline(items);

  return (
    <Stage
      photo="watch"
      sex={profile?.sex}
      heroShare={0.8}
      contentAnchor="top"
      chapters={CHAPTERS}
      active={0}
      copy={{ key: `notifications.${items ? 'ready' : 'loading'}`, eyebrow: 'Notifications', ...copy }}
      onBack={leaveStage}
      footer={null}
    >
      {byDay(items ?? []).map((day) => (
        <View key={day.localDate} style={styles.day}>
          <SectionHeader title={dayLabel(day.localDate)} />
          <View style={styles.card}>
            {day.items.map((item, index) => (
              <Row key={item.id} item={item} divided={index > 0} />
            ))}
          </View>
        </View>
      ))}
    </Stage>
  );
}

function Row({ item, divided }: { item: InboxItem; divided: boolean }) {
  const theme = useTheme();
  const time = new Date(item.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={`${item.unread ? 'New. ' : ''}${item.title}. ${item.body} ${time}`}
      onPress={() => router.push(item.href as never)}
      scaleTo={0.985}
      style={[styles.row, divided ? styles.divider : null]}
    >
      {item.kind === 'badge' ? (
        <Image source={achievementAssets[item.badgeId].unlocked} style={styles.badge} resizeMode="contain" accessible={false} />
      ) : (
        <MetricGlyph tone={item.tone} size={44} />
      )}
      <View style={styles.copy}>
        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.body}>{item.body}</Text>
      </View>
      <View style={styles.meta}>
        <Text style={styles.time}>{time}</Text>
        {item.unread ? <View style={[styles.dot, { backgroundColor: theme.primary }]} /> : null}
      </View>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  day: { marginTop: 20 },
  card: { borderRadius: 24, paddingHorizontal: 16, backgroundColor: act.card, borderWidth: StyleSheet.hairlineWidth, borderColor: act.hairline },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: act.hairline },
  badge: { width: 44, height: 44 },
  copy: { flex: 1, minWidth: 0 },
  title: { color: act.ink, fontSize: 16.5, fontWeight: '800', letterSpacing: -0.2 },
  body: { color: act.soft, fontSize: 13.5, lineHeight: 18.5, marginTop: 2 },
  meta: { alignItems: 'flex-end', alignSelf: 'flex-start', gap: 8, paddingTop: 2 },
  time: { color: act.muted, fontSize: 12.5, fontWeight: '700', fontVariant: ['tabular-nums'] },
  dot: { width: 8, height: 8, borderRadius: 4 },
});

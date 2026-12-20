import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { TodayTask, TodayTaskKind } from '@/src/data/todayTasks';
import { cine, Glow } from '@/src/run/components/Cinematic';
import { MetricGlyph, type MetricTone } from '@/src/ui/activity/primitives';
import { CoachPortrait } from '@/src/ui/coach/CoachBriefCard';
import { mealStill } from '@/src/ui/food/mealStills';
import { PressScale, ProgressFill } from '@/src/ui/motion';

const BASE = '#0B1011';

const TONE: Record<TodayTaskKind, MetricTone> = {
  sleep: 'sleep',
  checkin: 'recovery',
  workout: 'workouts',
  meal: 'fuel',
  plan: 'fuel',
  meds: 'heart',
  glucose: 'pulse',
  bp: 'heart',
  weigh: 'trophy',
  coach: 'exercise',
};

/** What is left of today, each thing doable from right here. Takes the place of the coach brief and the recovery card. */
export function LeftTodayCard({
  tasks,
  headline,
  busyId,
  onRun,
  onOpen,
}: {
  tasks: TodayTask[];
  /** The coach's one line for today. */
  headline: string | null;
  /** The task whose one-tap action is running. */
  busyId: string | null;
  /** The row's one-tap button. */
  onRun: (task: TodayTask) => void;
  /** The row itself. */
  onOpen: (task: TodayTask) => void;
}) {
  const [showDone, setShowDone] = useState(false);
  const open = tasks.filter((task) => !task.done);
  const done = tasks.filter((task) => task.done);
  const closed = open.length === 0 && tasks.length > 0;

  return (
    <View style={[styles.card, closed && styles.cardClosed]}>
      <Glow id="leftTodayGlow" cx={0.05} cy={0} r={0.9} opacity={closed ? 0.3 : 0.16} />
      <View style={styles.header}>
        <CoachPortrait ring={!closed} />
        <View style={styles.headerCopy}>
          <Text style={styles.kicker}>{closed ? 'DAY CLOSED' : 'LEFT TODAY'}</Text>
          <Text style={styles.headline} numberOfLines={2}>
            {closed ? 'Everything on today’s list is done.' : headline ?? 'Here is what’s still open.'}
          </Text>
        </View>
        <Text style={styles.count} accessibilityLabel={`${done.length} of ${tasks.length} done`}>
          {done.length}
          <Text style={styles.countOf}>/{tasks.length}</Text>
        </Text>
      </View>
      <View style={styles.track}>
        <ProgressFill ratio={tasks.length ? done.length / tasks.length : 0} color={cine.lime} height={5} />
      </View>

      {open.length ? (
        <View style={styles.list}>
          {open.map((task, index) => (
            <TaskRow key={task.id} task={task} first={index === 0} busy={busyId === task.id} onRun={onRun} onOpen={onOpen} />
          ))}
        </View>
      ) : null}

      {done.length ? (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: showDone }}
            onPress={() => setShowDone((value) => !value)}
            hitSlop={8}
            style={styles.doneToggle}
          >
            <Check size={14} />
            <Text style={styles.doneToggleText}>
              {done.length} done {showDone ? '⌃' : '⌄'}
            </Text>
          </Pressable>
          {showDone ? (
            <View style={[styles.list, styles.listDone]}>
              {done.map((task, index) => (
                <TaskRow key={task.id} task={task} first={index === 0} busy={false} onRun={onRun} onOpen={onOpen} />
              ))}
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

function TaskRow({
  task,
  first,
  busy,
  onRun,
  onOpen,
}: {
  task: TodayTask;
  first: boolean;
  busy: boolean;
  onRun: (task: TodayTask) => void;
  onOpen: (task: TodayTask) => void;
}) {
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={`${task.title}. ${task.detail}${task.done ? '. Done' : ''}`}
      onPress={() => onOpen(task)}
      style={[styles.row, !first && styles.rowRule]}
    >
      {task.recipeId ? (
        <View style={[styles.thumb, task.done && styles.faded]}>
          <Image source={mealStill(task.recipeId).source} style={styles.thumbImage} resizeMode="cover" accessibilityIgnoresInvertColors />
        </View>
      ) : (
        <View style={task.done ? styles.faded : null}>
          <MetricGlyph tone={TONE[task.kind]} size={44} />
        </View>
      )}
      <View style={styles.rowBody}>
        {task.now ? <Text style={styles.nowTag}>UP NOW</Text> : null}
        <Text style={[styles.rowTitle, task.done && styles.rowTitleDone]} numberOfLines={1}>
          {task.title}
        </Text>
        <Text style={styles.rowDetail} numberOfLines={2}>
          {task.detail}
        </Text>
      </View>
      {task.done ? (
        <View style={styles.doneMark}>
          <Check size={16} color="#050708" />
        </View>
      ) : task.quick ? (
        <PressScale
          accessibilityRole="button"
          accessibilityLabel={`${task.quick} ${task.title}`}
          disabled={busy}
          sense="commit"
          onPress={() => onRun(task)}
          style={[styles.quick, task.now && styles.quickNow]}
        >
          {busy ? (
            <ActivityIndicator size="small" color={task.now ? '#050708' : cine.lime} />
          ) : (
            <Text style={[styles.quickText, task.now && styles.quickTextNow]}>{task.quick}</Text>
          )}
        </PressScale>
      ) : (
        <Text style={styles.chevron}>›</Text>
      )}
    </PressScale>
  );
}

function Check({ size, color = cine.lime }: { size: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="m5 12.5 4.5 4.5L19 7.5" stroke={color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 26,
    padding: 16,
    marginBottom: 18,
    overflow: 'hidden',
    backgroundColor: BASE,
    borderWidth: 1,
    borderColor: 'rgba(199,255,50,0.16)',
  },
  cardClosed: { borderColor: cine.hairlineLime },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerCopy: { flex: 1, minWidth: 0 },
  kicker: { color: cine.lime, fontSize: 10, fontWeight: '800', letterSpacing: 1.4 },
  headline: { color: cine.ink, marginTop: 3, fontSize: 17, lineHeight: 21, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.4 },
  count: { color: cine.ink, fontSize: 30, fontWeight: '900', fontStyle: 'italic', letterSpacing: -1, fontVariant: ['tabular-nums'] },
  countOf: { color: cine.muted, fontSize: 16, fontWeight: '800', letterSpacing: 0 },
  track: { height: 5, borderRadius: 3, marginTop: 14, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.08)' },
  list: {
    marginTop: 14,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.035)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cine.hairline,
    paddingHorizontal: 12,
  },
  listDone: { marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
  rowRule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: cine.hairline },
  thumb: { width: 44, height: 44, borderRadius: 14, overflow: 'hidden', backgroundColor: '#111' },
  thumbImage: { width: 44, height: 44 },
  faded: { opacity: 0.5 },
  rowBody: { flex: 1, minWidth: 0, gap: 1 },
  nowTag: { color: cine.lime, fontSize: 9, fontWeight: '900', letterSpacing: 1.2 },
  rowTitle: { color: cine.ink, fontSize: 15, fontWeight: '800', letterSpacing: -0.2 },
  rowTitleDone: { color: cine.soft },
  rowDetail: { color: cine.muted, fontSize: 12, lineHeight: 16 },
  quick: {
    minWidth: 64,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(199,255,50,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(199,255,50,0.4)',
  },
  quickNow: { backgroundColor: cine.lime, borderColor: cine.lime },
  quickText: { color: cine.lime, fontSize: 13, fontWeight: '900' },
  quickTextNow: { color: '#050708' },
  doneMark: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: cine.lime },
  chevron: { color: 'rgba(245,247,246,0.35)', fontSize: 22, fontWeight: '600', paddingHorizontal: 4 },
  doneToggle: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 12, paddingHorizontal: 4 },
  doneToggleText: { color: cine.soft, fontSize: 13, fontWeight: '800' },
});

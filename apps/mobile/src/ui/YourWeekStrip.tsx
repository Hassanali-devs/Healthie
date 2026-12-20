import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type ScrollViewInstance,
} from 'react-native';
import { todayISO, weekdayIndex } from '@/src/data/dates';
import { PressScale } from '@/src/ui/motion';

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const PAST_WEEKS = 4;
const FUTURE_WEEKS = 1;

export type WeekDayItem = {
  iso: string;
  label: string;
  dayNumber: number;
  hasActivity: boolean;
  isToday: boolean;
  isFuture: boolean;
};

function addDaysISO(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function buildWeeks(anchorToday: string, completedDates: ReadonlySet<string>): WeekDayItem[][] {
  const currentMonday = addDaysISO(anchorToday, -weekdayIndex(anchorToday));
  const firstMonday = addDaysISO(currentMonday, -PAST_WEEKS * 7);
  const weekCount = PAST_WEEKS + 1 + FUTURE_WEEKS;

  return Array.from({ length: weekCount }, (_, weekIndex) => {
    const weekStart = addDaysISO(firstMonday, weekIndex * 7);
    return DAY_LABELS.map((label, dayIndex) => {
      const iso = addDaysISO(weekStart, dayIndex);
      return {
        iso,
        label,
        dayNumber: Number(iso.slice(8, 10)),
        hasActivity: completedDates.has(iso),
        isToday: iso === anchorToday,
        isFuture: iso > anchorToday,
      };
    });
  });
}

type Props = {
  selectedDate: string;
  onSelectDate: (iso: string) => void;
  /** ISO dates with a completed workout (or other activity mark). */
  completedDates: ReadonlySet<string>;
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;

function monthLabel(week: WeekDayItem[] | undefined): string {
  if (!week?.length) return '';
  const first = Number(week[0]!.iso.slice(5, 7)) - 1;
  const last = Number(week[week.length - 1]!.iso.slice(5, 7)) - 1;
  if (first === last) return MONTHS[first] ?? '';
  return `${(MONTHS[first] ?? '').slice(0, 3)} – ${(MONTHS[last] ?? '').slice(0, 3)}`;
}

export function YourWeekStrip({ selectedDate, onSelectDate, completedDates }: Props) {
  const today = todayISO();
  const [pageWidth, setPageWidth] = useState(0);
  const [visibleWeek, setVisibleWeek] = useState(PAST_WEEKS);
  const scroller = useRef<ScrollViewInstance>(null);

  const weeks = useMemo(() => buildWeeks(today, completedDates), [today, completedDates]);
  const currentWeekIndex = PAST_WEEKS;
  const doneThisWeek = (weeks[visibleWeek] ?? []).filter((day) => day.hasActivity).length;

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const width = Math.round(event.nativeEvent.layout.width);
    if (width > 0 && width !== pageWidth) setPageWidth(width);
  }, [pageWidth]);

  // Browsers ignore contentOffset, and opened the strip four weeks back.
  useEffect(() => {
    if (Platform.OS === 'web' && pageWidth) scroller.current?.scrollTo({ x: currentWeekIndex * pageWidth, animated: false });
  }, [pageWidth, currentWeekIndex]);

  const onMomentumEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (!pageWidth) return;
      const index = Math.round(event.nativeEvent.contentOffset.x / pageWidth);
      const week = weeks[index];
      if (!week) return;
      setVisibleWeek(index);
      const stillInWeek = week.some((day) => day.iso === selectedDate);
      if (stillInWeek) return;
      const preferred = week.find((day) => day.isToday) ?? week[0];
      if (preferred) onSelectDate(preferred.iso);
    },
    [pageWidth, weeks, selectedDate, onSelectDate],
  );

  const jumpToday = () => {
    scroller.current?.scrollTo({ x: currentWeekIndex * pageWidth, animated: true });
    setVisibleWeek(currentWeekIndex);
    onSelectDate(today);
  };

  const awayFromToday = visibleWeek !== currentWeekIndex || selectedDate !== today;

  return (
    <View style={styles.wrap} onLayout={onLayout}>
      <View style={styles.head}>
        <Text accessibilityRole="header" style={styles.title}>
          Your Week
        </Text>
        <View style={styles.headRight}>
          {awayFromToday ? (
            <PressScale accessibilityRole="button" accessibilityLabel="Jump to today" onPress={jumpToday} style={styles.todayChip}>
              <Text style={styles.todayChipText}>Today</Text>
            </PressScale>
          ) : null}
          <Text style={styles.month}>
            {monthLabel(weeks[visibleWeek])}
            {doneThisWeek ? <Text style={{ color: LIME }}>{`  ·  ${doneThisWeek} done`}</Text> : null}
          </Text>
        </View>
      </View>
      {pageWidth > 0 ? (
        <ScrollView
          ref={scroller}
          key={`week-strip-${pageWidth}`}
          horizontal
          pagingEnabled
          decelerationRate="fast"
          showsHorizontalScrollIndicator={false}
          contentOffset={{ x: currentWeekIndex * pageWidth, y: 0 }}
          onMomentumScrollEnd={onMomentumEnd}
        >
          {weeks.map((week, weekIndex) => (
            <View key={week[0]?.iso ?? weekIndex} style={[styles.weekRow, { width: pageWidth }]}>
              {week.map((day) => {
                const selected = day.iso === selectedDate;
                const ink = selected ? '#0A0D0E' : day.isToday ? LIME : day.isFuture ? 'rgba(245,247,246,0.42)' : '#F5F7F6';
                return (
                  <PressScale
                    key={day.iso}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${day.label} ${day.dayNumber}${day.hasActivity ? ', workout done' : ''}${day.isToday ? ', today' : ''}`}
                    onPress={() => onSelectDate(day.iso)}
                    style={styles.daySlot}
                  >
                    <View
                      style={[
                        styles.pill,
                        selected
                          ? styles.pillSelected
                          : day.isToday
                            ? styles.pillToday
                            : day.hasActivity
                              ? styles.pillDone
                              : null,
                      ]}
                    >
                      <Text style={[styles.dayLabel, { color: selected ? 'rgba(10,13,14,0.62)' : 'rgba(245,247,246,0.46)' }]}>
                        {day.label.slice(0, 1)}
                      </Text>
                      <Text style={[styles.dayNumber, { color: ink }]}>{day.dayNumber}</Text>
                      <View
                        style={[
                          styles.dot,
                          { backgroundColor: day.hasActivity ? (selected ? '#0A0D0E' : LIME) : 'transparent' },
                        ]}
                      />
                    </View>
                  </PressScale>
                );
              })}
            </View>
          ))}
        </ScrollView>
      ) : (
        <View style={styles.placeholder} />
      )}
    </View>
  );
}

const LIME = '#C7FF32';

const styles = StyleSheet.create({
  wrap: { width: '100%', marginBottom: 16 },
  head: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 10 },
  title: { color: '#F5F7F6', fontSize: 24, lineHeight: 28, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.9 },
  headRight: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 3 },
  month: { color: 'rgba(245,247,246,0.5)', fontSize: 12, fontWeight: '700' },
  todayChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(199,255,50,0.5)',
    backgroundColor: 'rgba(199,255,50,0.1)',
  },
  todayChipText: { color: LIME, fontSize: 11, fontWeight: '800' },
  weekRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 },
  daySlot: { flex: 1, alignItems: 'center' },
  pill: {
    width: '100%',
    maxWidth: 50,
    borderRadius: 16,
    paddingTop: 8,
    paddingBottom: 6,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.045)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  pillSelected: { backgroundColor: LIME, borderColor: LIME },
  pillToday: { borderColor: 'rgba(199,255,50,0.6)', backgroundColor: 'rgba(199,255,50,0.06)' },
  pillDone: { backgroundColor: 'rgba(199,255,50,0.05)' },
  dayLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  dayNumber: { fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'], marginTop: 2 },
  dot: { width: 5, height: 5, borderRadius: 3, marginTop: 4 },
  placeholder: { height: 72 },
});

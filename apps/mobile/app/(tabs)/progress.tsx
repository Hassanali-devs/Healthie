import { displayWeight } from '@flex/fitness-engine';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { listSessions, listWeights, personalRecords, type WeightRow } from '@/src/data/db';
import { todayISO } from '@/src/data/dates';
import { useApp } from '@/src/state/app';
import { Segment, TabScreen, Title } from '@/src/ui/kit';
import { MediaTile, SceneBanner } from '@/src/ui/media';
import { AnimatedBar, PressScale, StaggerItem, useProgress } from '@/src/ui/motion';
import { photos, progressActionPhoto } from '@/src/ui/photos';
import { ResponsiveGrid, ResponsiveSplit } from '@/src/ui/responsive';
import { useTheme } from '@/src/ui/theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function weekDatesSundayFirst(now = new Date()): string[] {
  const today = todayISO(now);
  const [year, month, day] = today.split('-').map(Number);
  const utc = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1));
  const start = new Date(utc);
  start.setUTCDate(start.getUTCDate() - utc.getUTCDay());
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start);
    date.setUTCDate(start.getUTCDate() + index);
    return date.toISOString().slice(0, 10);
  });
}

function formatSessionTip(count: number): string {
  if (count <= 0) return 'Rest';
  if (count === 1) return '1 sess';
  return `${count} sess`;
}

export default function Progress() {
  const theme = useTheme();
  const { db, account, profile } = useApp();
  const [weights, setWeights] = useState<WeightRow[]>([]);
  const [records, setRecords] = useState(0);
  const [sessionDates, setSessionDates] = useState<string[]>([]);
  const [metric, setMetric] = useState('Weight');
  const [selectedDay, setSelectedDay] = useState(new Date().getDay());
  const unit = profile?.unitSystem ?? 'metric';
  const weekDates = useMemo(() => weekDatesSundayFirst(), []);

  useFocusEffect(
    useCallback(() => {
      if (!db || !account) return;
      listWeights(db, account.id).then(setWeights);
      personalRecords(db, account.id).then((rows) => setRecords(rows.length));
      listSessions(db, account.id).then((rows) => {
        setSessionDates(rows.filter((row) => row.status === 'completed').map((row) => row.localDate));
      });
    }, [db, account]),
  );

  const activity = useMemo(
    () =>
      weekDates.map((date) => sessionDates.filter((sessionDate) => sessionDate === date).length),
    [weekDates, sessionDates],
  );

  const maxActivity = Math.max(...activity, 1);
  const selectedCount = activity[selectedDay] ?? 0;
  const weekTotal = activity.reduce((sum, count) => sum + count, 0);
  const latest = weights.at(-1);
  const weightLabel = latest ? `${displayWeight(latest.weightKg, unit)}${unit === 'imperial' ? ' lb' : ' kg'}` : '';
  const ringProgress = latest ? Math.min(1, Math.max(0.12, latest.weightKg / 120)) : 0;

  return (
    <TabScreen>
      <Title>Fitness Statistic</Title>
      <SceneBanner
        source={photos.weigh_in}
        height={118}
        eyebrow="Track"
        title="Your measured progress"
        body="Weigh-ins, photos, and records you logged."
      />

      <ResponsiveSplit
        style={{ marginBottom: 12 }}
        gap={14}
        left={
          <StaggerItem index={1}>
            <View
              style={{
                backgroundColor: theme.card,
                borderRadius: 28,
                paddingHorizontal: 18,
                paddingTop: 18,
                paddingBottom: 16,
                marginBottom: 4,
                flex: 1,
              }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
                <Text style={{ color: theme.ink, fontSize: 18, fontWeight: '700' }}>Workout Activity</Text>
                <Text style={{ color: theme.muted, fontSize: 12, fontWeight: '600' }}>
                  {weekTotal ? `${weekTotal} this week` : 'This week'}
                </Text>
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 168, paddingTop: 4 }}>
                {activity.map((value, index) => {
                  const active = index === selectedDay;
                  return (
                    <PressScale
                      key={DAYS[index]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={`${DAYS[index]}, ${formatSessionTip(value)}`}
                      onPress={() => setSelectedDay(index)}
                      style={{ alignItems: 'center', flex: 1, maxWidth: 48 }}
                    >
                      <View style={{ height: 28, justifyContent: 'flex-end', marginBottom: 6 }}>
                        {active ? (
                          <View
                            style={{
                              backgroundColor: '#FFFFFF',
                              paddingHorizontal: 8,
                              paddingVertical: 4,
                              borderRadius: 10,
                              minWidth: 44,
                              alignItems: 'center',
                            }}
                          >
                            <Text style={{ color: '#0A0A0A', fontWeight: '800', fontSize: 10 }} numberOfLines={1}>
                              {formatSessionTip(value)}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <View style={{ height: 112, justifyContent: 'flex-end', alignItems: 'center' }}>
                        <AnimatedBar
                          value={value}
                          max={maxActivity}
                          delay={index * 40}
                          active={active}
                          height={104}
                          width={18}
                          activeColor={theme.primary}
                          inactiveColor={theme.barInactive}
                        />
                      </View>
                      <Text
                        style={{
                          color: active ? theme.primary : theme.muted,
                          marginTop: 10,
                          fontSize: 11,
                          fontWeight: active ? '700' : '600',
                        }}
                      >
                        {DAYS[index]}
                      </Text>
                    </PressScale>
                  );
                })}
              </View>
              <Text style={{ color: theme.muted, fontSize: 12, marginTop: 12, textAlign: 'center' }}>
                {selectedCount > 0
                  ? `${DAYS[selectedDay]} · ${formatSessionTip(selectedCount)} completed`
                  : `${DAYS[selectedDay]} · no completed sessions`}
              </Text>
            </View>
          </StaggerItem>
        }
        right={
          <View style={{ gap: 12, flex: 1 }}>
            <StaggerItem index={2}>
              <View
                style={{
                  backgroundColor: theme.card,
                  borderRadius: 28,
                  padding: 18,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 16,
                  minHeight: 164,
                }}
              >
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Segment options={['Weight', 'Steps']} value={metric} onChange={setMetric} />
                  <Text style={{ color: theme.ink, fontSize: 30, fontWeight: '800', marginTop: 2, letterSpacing: -0.5 }}>
                    {metric === 'Weight' ? weightLabel || '—' : '—'}
                  </Text>
                  <Text style={{ color: theme.muted, marginTop: 6, fontSize: 13, lineHeight: 18 }}>
                    {metric === 'Weight'
                      ? weights.length
                        ? `${weights.length} weigh-in${weights.length === 1 ? '' : 's'} logged`
                        : 'Log a weigh-in to start the ring'
                      : 'No health source connected'}
                  </Text>
                </View>
                <WeightRing
                  progress={metric === 'Weight' ? ringProgress : 0}
                  label={metric === 'Weight' ? weightLabel || '—' : '—'}
                  empty={!latest && metric === 'Weight'}
                />
              </View>
            </StaggerItem>
            <StaggerItem index={3}>
              <View style={{ backgroundColor: theme.card, borderRadius: 28, padding: 18 }}>
                <Text style={{ color: theme.muted, fontSize: 13, fontWeight: '600' }}>Personal records</Text>
                <Text style={{ color: theme.ink, fontSize: 30, fontWeight: '800', marginTop: 6, letterSpacing: -0.5 }}>
                  {records}
                </Text>
                <Text style={{ color: theme.muted, marginTop: 4, fontSize: 13 }}>Comparable lifts saved</Text>
                <PressScale accessibilityRole="button" onPress={() => router.push('/workout/records')} style={{ marginTop: 14 }}>
                  <Text style={{ color: theme.primary, fontWeight: '700' }}>See all</Text>
                </PressScale>
              </View>
            </StaggerItem>
          </View>
        }
      />

      <ResponsiveGrid>
        {[
          { label: 'Log weight', href: '/progress/weight/new', body: 'Add a weigh-in' },
          { label: 'Measurements', href: '/progress/measurements', body: 'Tape & notes' },
          { label: 'Photos', href: '/progress/photos', body: 'Progress stills' },
          { label: 'Activity', href: '/progress/activity', body: 'Movement log' },
          { label: 'Weekly insights', href: '/progress/weekly', body: 'Week in review' },
          { label: 'Achievements', href: '/achievements', body: 'Badges & streaks' },
          { label: 'Challenges', href: '/challenges', body: 'Opt-in goals' },
        ].map((item, index) => (
          <MediaTile
            key={item.href}
            index={4 + index}
            title={item.label}
            body={item.body}
            source={progressActionPhoto(item.label)}
            onPress={() => router.push(item.href as never)}
          />
        ))}
      </ResponsiveGrid>
    </TabScreen>
  );
}

function WeightRing({ progress, label, empty }: { progress: number; label: string; empty?: boolean }) {
  const theme = useTheme();
  const size = 112;
  const stroke = 11;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const animated = useProgress(progress, 80);
  const glow = useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(0.97 + animated.value * 0.03, { damping: 18, stiffness: 160 }) }],
  }));
  const ringProps = useAnimatedProps(() => ({
    strokeDasharray: `${circumference * animated.value} ${circumference}`,
  }));

  return (
    <Animated.View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, glow]}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={theme.input} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={theme.primary}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          animatedProps={ringProps}
        />
      </Svg>
      <View style={{ position: 'absolute', alignItems: 'center', paddingHorizontal: 8 }}>
        <Text
          style={{
            color: empty ? theme.muted : theme.ink,
            fontSize: empty ? 18 : 20,
            fontWeight: '800',
            letterSpacing: -0.3,
          }}
          numberOfLines={1}
        >
          {label}
        </Text>
      </View>
    </Animated.View>
  );
}

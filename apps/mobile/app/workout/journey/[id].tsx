import {
  journeyById,
  phaseForWeek,
  programById,
  sessionForJourneyWeek,
} from '@flex/fitness-engine';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Alert, Text, View } from 'react-native';
import {
  abandonJourneyEnrollment,
  advanceJourneyWeek,
  enrollInJourney,
  getJourneyEnrollment,
  regenDietPlanForJourneyWeek,
  syncJourneyEnrollmentWeek,
  type JourneyEnrollment,
} from '@/src/data/db';
import { todayISO, weekdayIndex } from '@/src/data/dates';
import { markProgramCompleted } from '@/src/gamification';
import { useApp } from '@/src/state/app';
import { HeroCard } from '@/src/ui/HeroCard';
import { Button, Icon, Note, Screen, Section, StackHeader, Title } from '@/src/ui/kit';
import { StaggerItem } from '@/src/ui/motion';
import { journeyStill } from '@/src/ui/photos';
import { useResponsive } from '@/src/ui/responsive';
import { useTheme } from '@/src/ui/theme';
import { startWorkout } from '@/src/ui/workout';

export default function JourneyDetail() {
  const theme = useTheme();
  const { dual } = useResponsive();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, account, profile } = useApp();
  const journey = id ? journeyById(id) : undefined;
  const [enrollment, setEnrollment] = useState<JourneyEnrollment | null>(null);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(() => {
    if (!db || !account || !journey) {
      setEnrollment(null);
      return;
    }
    void (async () => {
      const row = await getJourneyEnrollment(db, account.id, journey.id);
      if (!row) {
        setEnrollment(null);
        return;
      }
      if (row.status === 'active') {
        const synced = await syncJourneyEnrollmentWeek(db, account.id, row.id, journey.durationWeeks);
        setEnrollment(synced ?? row);
        return;
      }
      setEnrollment(row.status === 'completed' ? row : null);
    })();
  }, [db, account, journey]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  const week = enrollment?.status === 'active' ? enrollment.currentWeek : 1;
  const phase = useMemo(() => (journey ? phaseForWeek(journey, week) : undefined), [journey, week]);
  const todaySession = useMemo(() => {
    if (!journey) return undefined;
    return sessionForJourneyWeek(journey, week, weekdayIndex(todayISO()));
  }, [journey, week]);
  const todayProgram = todaySession ? programById(todaySession.programId) : undefined;
  const isActive = enrollment?.status === 'active';
  const isCompleted = enrollment?.status === 'completed';

  async function startOrContinue() {
    if (!db || !account || !journey || busy) return;
    setBusy(true);
    try {
      let activeEnrollment = enrollment?.status === 'active' ? enrollment : null;
      if (!activeEnrollment) {
        activeEnrollment = await enrollInJourney(db, account.id, journey.id);
        setEnrollment(activeEnrollment);
        await regenDietPlanForJourneyWeek(db, account.id, {
          week: activeEnrollment.currentWeek,
          journeyId: journey.id,
          rationale: `Diet plan refreshed for journey “${journey.title}”. Coach will hold the new fuel focus.`,
        });
      }

      const pick = sessionForJourneyWeek(journey, activeEnrollment.currentWeek, weekdayIndex(todayISO()));
      const program = pick ? programById(pick.programId) : undefined;
      if (!program || program.exerciseIds.length === 0) return;

      const label = `${journey.title} · W${activeEnrollment.currentWeek} · ${program.title}`;
      await startWorkout(db, account.id, { label, exerciseIds: program.exerciseIds, localDate: todayISO() });
    } finally {
      setBusy(false);
    }
  }

  async function nextWeek() {
    if (!db || !account || !journey || !enrollment || enrollment.status !== 'active' || busy) return;
    setBusy(true);
    try {
      const weekKey = `${journey.id}:w${enrollment.currentWeek}`;
      const updated = await advanceJourneyWeek(db, account.id, enrollment.id, journey.durationWeeks);
      setEnrollment(updated);
      void markProgramCompleted(db, account.id, weekKey);
      if (updated?.status === 'completed') {
        void markProgramCompleted(db, account.id, `journey:${journey.id}`);
      }
    } finally {
      setBusy(false);
    }
  }

  function confirmLeave() {
    Alert.alert('Leave this journey?', 'Your finished workouts stay in your history. Joining again starts at week 1.', [
      { text: 'Stay', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: () => void leaveJourney() },
    ]);
  }

  async function leaveJourney() {
    if (!db || !account || !enrollment || enrollment.status !== 'active' || busy) return;
    setBusy(true);
    try {
      await abandonJourneyEnrollment(db, account.id, enrollment.id);
      setEnrollment(null);
    } finally {
      setBusy(false);
    }
  }

  if (!journey) {
    return (
      <Screen>
        <StackHeader title="Journey" />
        <Title>That journey was not found.</Title>
        <Button label="Browse programs" onPress={() => router.replace('/(tabs)/train')} />
      </Screen>
    );
  }

  const footerLabel = isCompleted
    ? 'Journey complete'
    : isActive
      ? `Continue week ${enrollment.currentWeek}`
      : 'Start journey';

  return (
    <Screen
      footer={
        <View style={{ gap: 10, width: '100%' }}>
          <Button
            label={busy ? 'Working…' : footerLabel}
            onPress={startOrContinue}
            disabled={busy || isCompleted || !todayProgram?.exerciseIds.length}
          />
          {isActive && enrollment.currentWeek < journey.durationWeeks ? (
            <Button label="Mark week complete" variant="soft" onPress={nextWeek} disabled={busy} />
          ) : null}
          {isActive ? (
            <Button label="Leave journey" variant="light" onPress={confirmLeave} disabled={busy} />
          ) : null}
        </View>
      }
    >
      <StackHeader title="Journey" />

      <StaggerItem index={0}>
        <HeroCard
          title={journey.title}
          subtitle={journey.subtitle}
          minutes={journey.minutesPerSession}
          level={`${journey.durationWeeks} weeks · ${journey.level}`}
          image={journeyStill(journey, profile?.sex)}
        />
      </StaggerItem>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 8, width: '100%' }}>
        <MetricTile
          accent
          icon={<Icon name="bolt" color={theme.onPrimary} />}
          value={`${journey.durationWeeks}w`}
          label="Duration"
          dual={dual}
        />
        <MetricTile
          icon={<Icon name="clock" color={theme.ink} />}
          value={`${journey.minutesPerSession}m`}
          label="Per session"
          dual={dual}
        />
      </View>

      <StaggerItem index={2}>
        <Text style={{ color: theme.ink, fontSize: 15, lineHeight: 22, marginBottom: 12 }}>{journey.pitch}</Text>
      </StaggerItem>

      <StaggerItem index={3}>
        <View style={{ backgroundColor: theme.card, borderRadius: 24, padding: 16, marginBottom: 14, width: '100%' }}>
          <Text style={{ color: theme.muted, fontSize: 12, fontWeight: '700', letterSpacing: 0.4 }}>OUTCOME FOCUS</Text>
          <Text style={{ color: theme.ink, fontSize: 16, fontWeight: '700', marginTop: 6 }}>{journey.outcomeFocus}</Text>
          {isActive ? (
            <Text style={{ color: theme.muted, marginTop: 8, fontSize: 13 }}>
              Week {enrollment.currentWeek} of {journey.durationWeeks}
              {phase ? ` · ${phase.name}` : ''}
            </Text>
          ) : null}
        </View>
      </StaggerItem>

      <Section title="Includes" />
      <StaggerItem index={4}>
        <View style={{ gap: 8, marginBottom: 16, width: '100%' }}>
          {journey.includes.map((item) => (
            <View key={item} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: theme.primary, marginTop: 6 }} />
              <Text style={{ color: theme.ink, flex: 1, fontSize: 14, lineHeight: 20 }}>{item}</Text>
            </View>
          ))}
        </View>
      </StaggerItem>

      {todayProgram ? (
        <>
          <Section title={isActive ? `This week’s session` : 'Week 1 session preview'} />
          <StaggerItem index={5}>
            <View style={{ backgroundColor: theme.card, borderRadius: 24, padding: 16, marginBottom: 14, width: '100%' }}>
              <Text style={{ color: theme.ink, fontWeight: '800', fontSize: 16 }}>{todayProgram.title}</Text>
              <Text style={{ color: theme.muted, marginTop: 4, fontSize: 13 }}>
                {todayProgram.minutes} min · {todayProgram.level}
              </Text>
              {phase?.fuelFocus ? (
                <Text style={{ color: theme.ink, marginTop: 10, fontSize: 13, lineHeight: 19 }}>
                  Fuel · {phase.fuelFocus}
                </Text>
              ) : null}
              <View style={{ marginTop: 12 }}>
                <Button
                  label="Open workout detail"
                  variant="light"
                  onPress={() => router.push(`/workout/program/${todayProgram.id}`)}
                />
              </View>
            </View>
          </StaggerItem>
        </>
      ) : null}

      <Section title="Phases" />
      {journey.phases.map((item, index) => {
        const activePhase = isActive && week >= item.weekStart && week <= item.weekEnd;
        return (
          <StaggerItem key={item.name} index={6 + index}>
            <View
              style={{
                backgroundColor: activePhase ? theme.primary : theme.card,
                borderRadius: 24,
                padding: 16,
                marginBottom: 10,
                width: '100%',
              }}
            >
              <Text
                style={{
                  color: activePhase ? theme.onPrimary : theme.ink,
                  fontWeight: '800',
                  fontSize: 16,
                }}
              >
                {item.name}
              </Text>
              <Text
                style={{
                  color: activePhase ? 'rgba(10,10,10,0.65)' : theme.muted,
                  marginTop: 4,
                  fontSize: 12,
                  fontWeight: '600',
                }}
              >
                Weeks {item.weekStart}–{item.weekEnd}
              </Text>
              <Text
                style={{
                  color: activePhase ? theme.onPrimary : theme.ink,
                  marginTop: 8,
                  fontSize: 14,
                  lineHeight: 20,
                }}
              >
                {item.focus}
              </Text>
              {item.fuelFocus ? (
                <Text
                  style={{
                    color: activePhase ? 'rgba(10,10,10,0.7)' : theme.muted,
                    marginTop: 8,
                    fontSize: 13,
                    lineHeight: 18,
                  }}
                >
                  Fuel: {item.fuelFocus}
                </Text>
              ) : null}
            </View>
          </StaggerItem>
        );
      })}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 8, width: '100%' }}>
        {[journey.level, ...journey.equipment].map((tag) => (
          <View key={tag} style={{ backgroundColor: theme.card, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999 }}>
            <Text style={{ color: theme.ink, fontWeight: '600', fontSize: 12 }}>{tag}</Text>
          </View>
        ))}
      </View>

      <Note
        title="Lifestyle coaching only"
        body={
          journey.safetyNote ??
          'Journeys shape training and fuel habits. They do not diagnose, treat, or replace your clinician.'
        }
      />

      {profile?.conditionIds?.length ? (
        <Text style={{ color: theme.muted, fontSize: 12, marginTop: 8, marginBottom: 24 }}>
          Matched to your profile when conditions or goals overlap — always optional to follow.
        </Text>
      ) : (
        <View style={{ height: 16 }} />
      )}
    </Screen>
  );
}

function MetricTile({
  value,
  label,
  accent,
  icon,
  dual,
}: {
  value: string;
  label: string;
  accent?: boolean;
  icon: ReactNode;
  dual: boolean;
}) {
  const theme = useTheme();
  return (
    <StaggerItem index={1} style={{ flexGrow: 1, flexBasis: dual ? '46%' : '46%', minWidth: 140, maxWidth: '100%' }}>
      <View
        style={{
          minHeight: 110,
          borderRadius: 24,
          backgroundColor: accent ? theme.primary : theme.card,
          padding: 16,
          justifyContent: 'space-between',
          width: '100%',
        }}
      >
        {icon}
        <View>
          <Text style={{ color: accent ? theme.onPrimary : theme.ink, fontSize: 24, fontWeight: '900', fontStyle: 'italic' }} numberOfLines={1}>
            {value}
          </Text>
          <Text style={{ color: accent ? 'rgba(10,10,10,0.65)' : theme.muted, marginTop: 4 }} numberOfLines={1}>
            {label}
          </Text>
        </View>
      </View>
    </StaggerItem>
  );
}

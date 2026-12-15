import { conditionCoachLines, energyBalance, type Goal } from '@formiq/fitness-engine';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { askCoach } from '@/src/data/coachClient';
import {
  addMessage,
  addProposal,
  countCompletedSessions,
  getTargets,
  latestBp,
  latestCheckIn,
  latestGlucose,
  latestMedCheckIn,
  latestSleep,
  listMeals,
  listMessages,
} from '@/src/data/db';
import { currentWeek, todayISO } from '@/src/data/dates';
import { useApp } from '@/src/state/app';
import { GOAL_LABEL } from '@/src/ui/cinematic';
import { TabScreen, Title } from '@/src/ui/kit';
import { SceneBanner } from '@/src/ui/media';
import { PressScale, StaggerItem, enterUp } from '@/src/ui/motion';
import { photos } from '@/src/ui/photos';
import { useTheme } from '@/src/ui/theme';

const PROMPTS = [
  'How am I doing this week?',
  'What should I eat next?',
  'Should I train today?',
  'How are my vitals looking?',
  'Remind me about my meds boundary',
];

export default function Coach() {
  const theme = useTheme();
  const { db, account, plan, profile } = useApp();
  const [messages, setMessages] = useState<{ id: string; role: string; body: string }[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [provider, setProvider] = useState<string>('local');
  const [pendingFollowUps, setPendingFollowUps] = useState<string[]>([]);

  const load = useCallback(() => {
    if (!db || !account) return;
    listMessages(db, account.id).then(setMessages);
  }, [db, account]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const goalLabel = useMemo(() => {
    const goal = profile?.goal as Goal | null | undefined;
    return goal ? GOAL_LABEL[goal] : undefined;
  }, [profile?.goal]);

  async function send(raw?: string) {
    if (!db || !account || busy) return;
    const message = (raw ?? text).trim();
    if (!message) return;
    setText('');
    setBusy(true);
    setPendingFollowUps([]);
    try {
      await addMessage(db, account.id, 'user', message);
      load();
      const week = currentWeek();
      const today = todayISO();
      const completed = await countCompletedSessions(db, account.id, week.from, week.to);
      const meals = await listMeals(db, account.id, today, today);
      const checkIn = await latestCheckIn(db, account.id);
      const targets = await getTargets(db, account.id);
      const glucose = await latestGlucose(db, account.id);
      const bp = await latestBp(db, account.id);
      const sleep = await latestSleep(db, account.id);
      const medCheck = await latestMedCheckIn(db, account.id);
      const planned = plan?.plan.days.filter((day) => day.kind === 'training').length ?? 0;
      const loggedKcal = meals.reduce((sum, meal) => sum + meal.kcal, 0);
      const balance = energyBalance({
        loggedKcal,
        targetKcal: targets?.kcal ?? null,
        hideCalories: profile?.hideCalorieTargets || targets?.hideCalories,
        mealsLogged: meals.length,
      });
      const reply = await askCoach({
        message,
        completedSessionsThisWeek: completed,
        plannedSessionsThisWeek: planned,
        mealsLoggedToday: meals.length,
        latestCheckIn: checkIn ? { energy: checkIn.energy, soreness: checkIn.soreness, stress: checkIn.stress } : null,
        conditionHints: conditionCoachLines(profile?.conditionIds ?? []),
        medicationNames: (profile?.medications ?? []).map((item) => item.name),
        displayName: profile?.displayName,
        goalLabel,
        balance: {
          status: balance.status,
          headline: balance.headline,
          detail: balance.detail,
          loggedKcal: balance.loggedKcal,
          targetKcal: balance.targetKcal,
        },
        latestGlucoseLabel: glucose ? `${Math.round(glucose.mgDl)} mg/dL` : null,
        latestBpLabel: bp ? `${bp.systolic}/${bp.diastolic}` : null,
        latestSleepLabel: sleep ? `${sleep.hours}h` : null,
        medRhythmToday: !!medCheck && medCheck.localDate === today,
      });
      setProvider(reply.provider);
      await addMessage(db, account.id, 'coach', reply.message);
      setPendingFollowUps(reply.followUpQuestions ?? []);
      if (reply.proposedActions[0]) {
        const action = reply.proposedActions[0];
        if (action.type === 'open-train') {
          setPendingFollowUps((current) => ['Open Train', ...current.filter((item) => item !== 'Open Train')]);
        } else if (action.type === 'log-meal') {
          setPendingFollowUps((current) => ['Open Meal Snap', ...current.filter((item) => item !== 'Open Meal Snap')]);
        } else if (action.type === 'open-health') {
          const href = action.id === 'meds-rhythm' ? '/health/meds' : '/settings/health';
          setPendingFollowUps((current) => [`Open ${action.title}`, ...current]);
          router.push(href as never);
        } else {
          const id = await addProposal(db, account.id, { kind: action.type, title: action.title, rationale: action.rationale, payload: {} });
          await addMessage(db, account.id, 'coach', `Proposal ready: ${action.title}`);
          router.push(`/coach/proposal/${id}`);
        }
      }
      load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <TabScreen>
      <Title subtitle="Hybrid coach — on-device brain, optional cloud LLM. Not a medical device.">Coach</Title>
      <SceneBanner
        source={photos.coach_hd}
        height={132}
        eyebrow={
          provider === 'openai' || provider === 'anthropic' ? 'Cloud + local safety' : 'On-device'
        }
        title="Your health-aware coach"
        body="Trained on your logs, conditions, and balance — never on dosing."
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 12 }}>
        {PROMPTS.map((prompt) => (
          <PressScale
            key={prompt}
            accessibilityRole="button"
            disabled={busy}
            onPress={() => send(prompt)}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 10,
              borderRadius: 999,
              backgroundColor: theme.card,
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.06)',
            }}
          >
            <Text style={{ color: theme.ink, fontWeight: '700', fontSize: 13 }}>{prompt}</Text>
          </PressScale>
        ))}
      </ScrollView>

      {messages.length === 0 ? (
        <StaggerItem index={1}>
          <View style={{ backgroundColor: theme.card, borderRadius: 28, padding: 18, marginBottom: 12 }}>
            <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1.1 }}>START HERE</Text>
            <Text style={{ color: theme.ink, fontSize: 22, fontWeight: '800', marginTop: 8, letterSpacing: -0.4 }}>Ask anything about this week</Text>
            <Text style={{ color: theme.muted, marginTop: 8, lineHeight: 20 }}>
              Training coverage, meal balance, or habits around your health map. Tap a chip or type below.
            </Text>
          </View>
        </StaggerItem>
      ) : null}

      {messages.map((message, index) => (
        <Animated.View
          key={message.id}
          entering={enterUp(Math.min(index, 6))}
          style={{
            alignSelf: message.role === 'user' ? 'flex-end' : 'flex-start',
            backgroundColor: message.role === 'user' ? theme.primary : theme.card,
            borderRadius: 22,
            padding: 14,
            marginVertical: 6,
            maxWidth: '88%',
          }}
        >
          <Text style={{ color: message.role === 'user' ? theme.onPrimary : theme.ink, lineHeight: 20 }}>{message.body}</Text>
        </Animated.View>
      ))}

      {pendingFollowUps.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
          {pendingFollowUps.map((item) => (
            <PressScale
              key={item}
              accessibilityRole="button"
              onPress={() => {
                if (item === 'Open Train') return router.push('/(tabs)/train');
                if (item === 'Open Meal Snap') return router.push('/nutrition/scan');
                return send(item);
              }}
              style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: theme.primarySoft }}
            >
              <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 13 }}>{item}</Text>
            </PressScale>
          ))}
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', gap: 8, marginTop: 14, marginBottom: 8 }}>
        <PressScale
          accessibilityRole="button"
          onPress={() => router.push('/nutrition/scan')}
          style={{ flex: 1, minHeight: 44, borderRadius: 22, backgroundColor: theme.card, alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={{ color: theme.ink, fontWeight: '700' }}>Meal Snap</Text>
        </PressScale>
        <PressScale
          accessibilityRole="button"
          onPress={() => router.push('/(tabs)/train')}
          style={{ flex: 1, minHeight: 44, borderRadius: 22, backgroundColor: theme.card, alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={{ color: theme.ink, fontWeight: '700' }}>Train</Text>
        </PressScale>
      </View>

      <StaggerItem index={2}>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 4, alignItems: 'center' }}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Message your coach"
            placeholderTextColor={theme.muted}
            editable={!busy}
            onSubmitEditing={() => send()}
            style={{ flex: 1, minHeight: 52, borderRadius: 26, backgroundColor: theme.input, color: theme.ink, paddingHorizontal: 16 }}
          />
          <PressScale
            accessibilityRole="button"
            accessibilityLabel="Send"
            disabled={busy || !text.trim()}
            onPress={() => send()}
            style={{
              width: 52,
              height: 52,
              borderRadius: 26,
              backgroundColor: theme.primary,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: busy || !text.trim() ? 0.45 : 1,
            }}
          >
            {busy ? <ActivityIndicator color={theme.onPrimary} /> : <Text style={{ color: theme.onPrimary, fontWeight: '800', fontSize: 18 }}>↑</Text>}
          </PressScale>
        </View>
      </StaggerItem>
    </TabScreen>
  );
}

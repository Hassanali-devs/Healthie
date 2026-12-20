import { sanitizeCoachMessage, type CoachBrief } from '@flex/fitness-engine';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { buildCoachContext } from '@/src/data/buildCoachContext';
import { readableWeekKeys } from '@/src/data/dates';
import { applyCoachMemoryUpdates } from '@/src/data/coachMemory';
import { askCoach, transcribeCoachAudio } from '@/src/data/coachClient';
import { persistCoachVoice } from '@/src/data/coachVoiceFiles';
import {
  addMessage,
  addProposal,
  listCoachMemories,
  listMessages,
  type CoachMemoryRow,
  type CoachMessageRow,
} from '@/src/data/db';
import { loadCoachBrief } from '@/src/data/loadCoachBrief';
import { createId } from '@/src/data/auth';
import { formatVoiceDuration, liveActivities } from '@/src/liveActivities';
import { sense } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { CoachBriefCard } from '@/src/ui/coach/CoachBriefCard';
import { HoldToTalkMic, RecordingStrip, type VoiceDraft } from '@/src/ui/coach/CoachVoiceRecorder';
import { ProposalActionCard, type CoachActionCard } from '@/src/ui/coach/ProposalActionCard';
import { VoiceNoteBubble } from '@/src/ui/coach/VoiceNoteBubble';
import { Icon } from '@/src/ui/kit';
import { PressScale, enterUp } from '@/src/ui/motion';
import { photos } from '@/src/ui/photos';
import { ResponsiveShell, useResponsive } from '@/src/ui/responsive';
import { useTheme } from '@/src/ui/theme';

const PROMPTS = [
  'How am I doing this week?',
  'What should I eat next?',
  'Should I train today?',
  'How are my vitals looking?',
];

const TAB_BAR_HEIGHT = 88;

function CoachFace({ size, ring = false }: { size: number; ring?: boolean }) {
  const theme = useTheme();
  const outer = ring ? size + 10 : size;
  return (
    <View
      style={{
        width: outer,
        height: outer,
        borderRadius: outer / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: ring ? 'rgba(199,255,50,0.18)' : 'transparent',
      }}
    >
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          overflow: 'hidden',
          borderWidth: ring ? 2.5 : 1.5,
          borderColor: ring ? theme.primary : 'rgba(199,255,50,0.35)',
          backgroundColor: '#111',
          shadowColor: theme.primary,
          shadowOpacity: ring ? 0.35 : 0,
          shadowRadius: ring ? 12 : 0,
          shadowOffset: { width: 0, height: 4 },
        }}
      >
        <Image source={photos.coach_hero} style={{ width: size, height: size }} resizeMode="cover" />
      </View>
    </View>
  );
}

export default function Coach() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { dual, isTablet } = useResponsive();
  const { db, account, plan, profile } = useApp();
  const listRef = useRef<FlatList>(null);
  const [messages, setMessages] = useState<CoachMessageRow[]>([]);
  const [memories, setMemories] = useState<CoachMemoryRow[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [pendingFollowUps, setPendingFollowUps] = useState<string[]>([]);
  const [pendingActions, setPendingActions] = useState<CoachActionCard[]>([]);
  const [showMemory, setShowMemory] = useState(false);
  const [showTools, setShowTools] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [canGoBack, setCanGoBack] = useState(false);
  const [holdingVoice, setHoldingVoice] = useState(false);
  const [holdMs, setHoldMs] = useState(0);
  const [brief, setBrief] = useState<CoachBrief | null>(null);

  const load = useCallback(async () => {
    if (!db || !account) return;
    const [nextMessages, nextMemories, nextBrief] = await Promise.all([
      listMessages(db, account.id),
      listCoachMemories(db, account.id),
      loadCoachBrief({ db, userId: account.id, profile, plan }),
    ]);
    setMessages(
      nextMessages.map((item) => {
        if (item.role !== 'coach') return item;
        const body = sanitizeCoachMessage(item.body);
        // Drop schema-junk bubbles instead of showing "message"/"proposedActions" keys.
        if (!body || /proposedActions|followUpQuestions|memoryUpdates|"message"\s*:/.test(body)) {
          return { ...item, body: 'Sorry — that reply got scrambled. Ask me again?' };
        }
        return { ...item, body };
      }),
    );
    setMemories(nextMemories);
    setBrief(nextBrief);
  }, [db, account, profile, plan]);

  useFocusEffect(
    useCallback(() => {
      setCanGoBack(router.canGoBack());
      void load();
      return () => {
        Keyboard.dismiss();
        setKeyboardVisible(false);
      };
    }, [load]),
  );

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => setKeyboardVisible(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const scrollToLatest = useCallback((animated = true) => {
    requestAnimationFrame(() => {
      listRef.current?.scrollToEnd({ animated });
    });
  }, []);

  const leaveCoach = useCallback(() => {
    Keyboard.dismiss();
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/today');
  }, []);

  // Tabs swallow the native stack edge-swipe — mirror the back button with a left-edge pan.
  const edgeBackGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(canGoBack)
        .activeOffsetX(18)
        .failOffsetY([-24, 24])
        .onEnd((event) => {
          'worklet';
          if (event.translationX > 56 || event.velocityX > 520) {
            runOnJS(leaveCoach)();
          }
        }),
    [canGoBack, leaveCoach],
  );

  useEffect(() => {
    if (!messages.length && !busy) return;
    const timer = setTimeout(() => scrollToLatest(true), 60);
    return () => clearTimeout(timer);
  }, [messages.length, pendingActions.length, pendingFollowUps.length, busy, scrollToLatest]);

  const firstName = useMemo(() => {
    const name = profile?.displayName?.trim();
    if (!name) return null;
    return name.split(/\s+/)[0];
  }, [profile?.displayName]);

  const tools = useMemo(
    () => [
      { id: 'meal', label: 'Snap', onPress: () => router.push('/snap') },
      { id: 'diet', label: 'Diet plan', onPress: () => router.push('/nutrition/meal-plan') },
      { id: 'snaps', label: 'Snap media', onPress: () => router.push('/snaps') },
      { id: 'train', label: 'Train', onPress: () => router.push('/(tabs)/train') },
      { id: 'recovery', label: 'Recovery', onPress: () => router.push('/recovery') },
      { id: 'health', label: 'Health map', onPress: () => router.push('/settings/health') },
      { id: 'meds', label: 'Meds rhythm', onPress: () => router.push('/health/meds') },
      { id: 'memory', label: 'Memory', onPress: () => setShowMemory(true) },
    ],
    [],
  );

  async function handleAction(action: CoachActionCard) {
    if (!db || !account) return;
    Keyboard.dismiss();
    const href = typeof action.payload?.href === 'string' ? action.payload.href : null;
    if (action.type === 'open-train') return router.push((href as never) || '/(tabs)/train');
    if (action.type === 'log-meal') return router.push((href as never) || '/nutrition/meal-plan');
    if (action.type === 'open-diet') return router.push((href as never) || '/nutrition/meal-plan');
    if (action.type === 'open-recovery') return router.push((href as never) || '/recovery');
    if (action.type === 'open-health') {
      return router.push((href as never) || (action.id === 'meds-rhythm' ? '/health/meds' : '/settings/health'));
    }
    if (action.type === 'adjust-session' || action.type === 'weekly' || action.type === 'adjust-diet') {
      const id = await addProposal(db, account.id, {
        kind: action.type,
        title: action.title,
        rationale: action.rationale,
        payload: action.payload ?? {},
      });
      router.push(`/coach/proposal/${id}`);
    }
  }

  useEffect(() => {
    if (!holdingVoice) {
      void liveActivities.endVoice(true);
      return;
    }
    const started = Date.now();
    void liveActivities.startVoice({
      title: 'Recording',
      durationLabel: '0:00',
      detail: 'Hold to talk',
    });
    const tick = setInterval(() => {
      const ms = Date.now() - started;
      setHoldMs(ms);
      void liveActivities.updateVoice({
        title: 'Recording',
        durationLabel: formatVoiceDuration(ms),
        detail: 'Hold to talk',
      });
    }, 100);
    return () => {
      clearInterval(tick);
      setHoldMs(0);
      void liveActivities.endVoice(true);
    };
  }, [holdingVoice]);

  async function send(raw?: string, voice?: VoiceDraft) {
    if (!db || !account || busy) return;
    const typed = (raw ?? text).trim();
    if (!typed && !voice) return;

    setText('');
    setBusy(true);
    setPendingFollowUps([]);
    setPendingActions([]);
    setHoldingVoice(false);
    scrollToLatest(true);

    try {
      let message = typed;
      let audioUri: string | null = null;
      let durationMs: number | null = null;
      let kind: 'text' | 'voice' = 'text';
      const messageId = createId();

      if (voice) {
        // Persist first so the bubble can appear immediately while we transcribe quietly.
        audioUri = await persistCoachVoice(voice.uri, messageId);
        durationMs = voice.durationMs;
        kind = 'voice';
        await addMessage(db, account.id, 'user', 'Voice note', {
          id: messageId,
          kind,
          audioUri,
          durationMs,
        });
        await load();
        scrollToLatest(true);

        const transcribed = await transcribeCoachAudio({ uri: voice.uri, mimeType: 'audio/m4a' });
        if (!transcribed.ok) {
          sense.play('error');
          // Keep the voice bubble; coach will explain the miss.
          message = 'I sent a voice note but it couldn’t be transcribed.';
          await addMessage(
            db,
            account.id,
            'coach',
            transcribed.message || 'I couldn’t catch that voice note — try holding the mic and speaking again?',
          );
          await load();
          return;
        }
        message = transcribed.text;
        // Refresh the same bubble body with transcript (replace via new coach path: update row).
        await db.runAsync('UPDATE coach_messages SET body = ? WHERE id = ?', message, messageId);
        await load();
      } else {
        await addMessage(db, account.id, 'user', message);
        await load();
        scrollToLatest(true);
      }

      const context = await buildCoachContext({
        db,
        userId: account.id,
        message,
        profile,
        plan,
      });
      const reply = await askCoach(context);
      await applyCoachMemoryUpdates(db, account.id, reply.memoryUpdates);
      const coachBody = sanitizeCoachMessage(reply.message) || 'I hit a snag formatting that reply. Try asking once more?';
      await addMessage(db, account.id, 'coach', coachBody);
      setPendingFollowUps((reply.followUpQuestions ?? []).slice(0, 1));
      setPendingActions(
        (reply.proposedActions ?? []).slice(0, 1).map((action) => ({
          id: action.id,
          type: action.type,
          title: action.title,
          rationale: action.rationale,
          payload: action.payload,
        })),
      );
      await load();
      scrollToLatest(true);
    } finally {
      setBusy(false);
      scrollToLatest(true);
    }
  }

  const composerPad = keyboardVisible
    ? Math.max(insets.bottom > 0 ? 8 : 12, 10)
    : Math.max(insets.bottom, 12) + TAB_BAR_HEIGHT + 16;

  const emptyState = (
    <View style={styles.emptyWrap}>
      <Text style={{ color: theme.ink, fontSize: isTablet ? 22 : 20, fontWeight: '800', letterSpacing: -0.4 }}>
        {firstName ? `I’m on it, ${firstName}` : 'Ask me anything'}
      </Text>
      <Text style={{ color: theme.muted, fontSize: 12, fontWeight: '700', marginTop: 12, marginBottom: 10 }}>Try asking</Text>
      <View style={{ gap: 8 }}>
        {PROMPTS.map((prompt) => (
          <PressScale
            key={prompt}
            accessibilityRole="button"
            disabled={busy}
            onPress={() => {
              void send(prompt);
            }}
            style={{
              paddingHorizontal: 16,
              paddingVertical: 14,
              borderRadius: 18,
              backgroundColor: theme.card,
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.06)',
            }}
          >
            <Text style={{ color: theme.ink, fontWeight: '600', fontSize: 14 }}>{prompt}</Text>
          </PressScale>
        ))}
      </View>
    </View>
  );

  const footerExtras = (
    <View style={{ paddingTop: 4, paddingBottom: 8 }}>
      {busy ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 8, paddingLeft: 4 }}>
          <CoachFace size={28} />
          <View
            style={{
              backgroundColor: theme.card,
              borderRadius: 18,
              paddingHorizontal: 14,
              paddingVertical: 12,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <ActivityIndicator color={theme.primary} size="small" />
            <Text style={{ color: theme.muted, fontSize: 13 }}>Coach is thinking…</Text>
          </View>
        </View>
      ) : null}

      {pendingActions.map((action) => (
        <ProposalActionCard key={`${action.id}-${action.title}`} action={action} onPress={() => handleAction(action)} />
      ))}

      {pendingFollowUps.length ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingVertical: 8 }}
          keyboardShouldPersistTaps="handled"
        >
          {pendingFollowUps.map((item) => (
            <PressScale
              key={item}
              accessibilityRole="button"
              onPress={() => send(item)}
              style={{ paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, backgroundColor: theme.primarySoft }}
            >
              <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 13 }}>{item}</Text>
            </PressScale>
          ))}
        </ScrollView>
      ) : null}
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={0}
    >
      <View style={{ flex: 1, paddingTop: insets.top + 4 }}>
        {canGoBack ? (
          <GestureDetector gesture={edgeBackGesture}>
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={styles.edgeBackHit}
            />
          </GestureDetector>
        ) : null}
        <ResponsiveShell style={styles.header}>
          <View style={styles.coachHeader}>
            {canGoBack ? (
              <PressScale
                accessibilityRole="button"
                accessibilityLabel="Go back"
                onPress={leaveCoach}
                style={styles.backBtn}
              >
                <Icon name="back" color={theme.ink} />
              </PressScale>
            ) : null}
            <CoachFace size={76} ring />
            <View style={styles.coachHeaderCopy}>
              <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1.1 }}>FLEX COACH</Text>
              <Text style={{ color: theme.ink, fontSize: 24, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.6, marginTop: 2 }}>
                {firstName ? `Hey ${firstName}` : 'Your coach'}
              </Text>
              <Text style={{ color: theme.muted, fontSize: 13, marginTop: 3 }}>
                {busy ? 'Typing…' : 'Ready when you are'}
              </Text>
            </View>
            <PressScale
              accessibilityRole="button"
              accessibilityLabel="Coach tools"
              onPress={() => {
                Keyboard.dismiss();
                setShowTools(true);
              }}
              style={styles.headerChip}
            >
              <Text style={{ color: theme.ink, fontWeight: '700', fontSize: 12 }}>Tools</Text>
            </PressScale>
          </View>
        </ResponsiveShell>

        <ResponsiveShell style={{ flex: 1 }} noPad={false}>
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => item.id}
            style={{ flex: 1 }}
            contentContainerStyle={{
              paddingBottom: 12,
              flexGrow: 1,
              justifyContent: messages.length === 0 ? 'flex-start' : undefined,
            }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            onScrollBeginDrag={() => Keyboard.dismiss()}
            onContentSizeChange={() => {
              if (messages.length > 0 || busy) scrollToLatest(false);
            }}
            ListHeaderComponent={
              <View>
                {brief ? (
                  <CoachBriefCard
                    brief={brief}
                    onOpenItem={(item) => {
                      if (!item.action) return;
                      void handleAction({
                        id: item.action.id,
                        type: item.action.type,
                        title: item.action.title,
                        rationale: item.action.rationale,
                        payload: { href: item.action.href },
                      });
                    }}
                    onOpenAction={() => {
                      if (!brief.nextAction) return;
                      void handleAction({
                        id: brief.nextAction.id,
                        type: brief.nextAction.type,
                        title: brief.nextAction.title,
                        rationale: brief.nextAction.rationale,
                        payload: { href: brief.nextAction.href },
                      });
                    }}
                  />
                ) : null}
                {messages.length === 0 ? emptyState : null}
              </View>
            }
            ListFooterComponent={footerExtras}
            renderItem={({ item, index }) => (
              <Animated.View
                entering={enterUp(Math.min(index, 6))}
                style={{
                  alignSelf: item.role === 'user' ? 'flex-end' : 'flex-start',
                  flexDirection: 'row',
                  alignItems: 'flex-end',
                  gap: 8,
                  marginVertical: 5,
                  maxWidth: dual ? '72%' : '88%',
                }}
              >
                {item.role === 'user' ? null : <CoachFace size={28} />}
                <View
                  style={{
                    flexShrink: 1,
                    backgroundColor: item.role === 'user' ? theme.primary : theme.card,
                    borderRadius: 20,
                    borderBottomRightRadius: item.role === 'user' ? 6 : 20,
                    borderBottomLeftRadius: item.role === 'user' ? 20 : 6,
                    paddingHorizontal: 14,
                    paddingVertical: 12,
                  }}
                >
                  {item.kind === 'voice' && item.audioUri ? (
                    <VoiceNoteBubble
                      uri={item.audioUri}
                      durationMs={item.durationMs}
                      transcript={item.body}
                      mine={item.role === 'user'}
                    />
                  ) : (
                    <Text style={{ color: item.role === 'user' ? theme.onPrimary : theme.ink, lineHeight: 20, fontSize: 15 }}>
                      {item.body}
                    </Text>
                  )}
                </View>
              </Animated.View>
            )}
          />
        </ResponsiveShell>

        <ResponsiveShell
          style={{
            paddingBottom: composerPad,
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: 'rgba(255,255,255,0.08)',
            paddingTop: 10,
            backgroundColor: theme.background,
          }}
        >
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
            <HoldToTalkMic
              disabled={busy}
              recording={holdingVoice}
              onRecordingChange={(active) => {
                if (active) Keyboard.dismiss();
                setHoldingVoice(active);
              }}
              onRecorded={(draft) => {
                void send(undefined, draft);
              }}
            />
            {holdingVoice ? (
              <RecordingStrip durationMs={holdMs} />
            ) : (
              <>
                <TextInput
                  value={text}
                  onChangeText={setText}
                  placeholder="Message your coach"
                  placeholderTextColor={theme.muted}
                  multiline
                  blurOnSubmit={false}
                  onFocus={() => {
                    scrollToLatest(true);
                  }}
                  onSubmitEditing={() => {
                    if (Platform.OS !== 'ios') void send();
                  }}
                  style={{
                    flex: 1,
                    minHeight: 48,
                    maxHeight: 120,
                    borderRadius: 24,
                    backgroundColor: theme.input,
                    color: theme.ink,
                    paddingHorizontal: 16,
                    paddingTop: Platform.OS === 'ios' ? 13 : 12,
                    paddingBottom: Platform.OS === 'ios' ? 13 : 12,
                    fontSize: 16,
                    lineHeight: 20,
                  }}
                />
                <PressScale
                  accessibilityRole="button"
                  accessibilityLabel="Send"
                  sense="commit"
                  disabled={busy || !text.trim()}
                  onPress={() => {
                    void send();
                  }}
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 24,
                    backgroundColor: theme.primary,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: busy || !text.trim() ? 0.45 : 1,
                  }}
                >
                  {busy ? (
                    <ActivityIndicator color={theme.onPrimary} />
                  ) : (
                    <Text style={{ color: theme.onPrimary, fontWeight: '800', fontSize: 18 }}>↑</Text>
                  )}
                </PressScale>
              </>
            )}
          </View>
        </ResponsiveShell>
      </View>

      <Modal visible={showTools} animationType="slide" transparent onRequestClose={() => setShowTools(false)}>
        <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.55)' }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => setShowTools(false)} style={StyleSheet.absoluteFill} />
          <View
            style={{
              backgroundColor: theme.background,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              padding: 20,
              paddingBottom: Math.max(insets.bottom, 20),
            }}
          >
            <Text style={{ color: theme.ink, fontSize: 22, fontWeight: '900', fontStyle: 'italic' }}>Coach tools</Text>
            <Text style={{ color: theme.muted, marginTop: 6, marginBottom: 16, lineHeight: 19 }}>
              Jump into logs and plans without leaving the conversation.
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {tools.map((tool) => (
                <PressScale
                  key={tool.id}
                  accessibilityRole="button"
                  onPress={() => {
                    setShowTools(false);
                    if (tool.id === 'memory') {
                      setShowMemory(true);
                      return;
                    }
                    tool.onPress();
                  }}
                  style={{
                    paddingHorizontal: 14,
                    paddingVertical: 12,
                    borderRadius: 18,
                    backgroundColor: theme.card,
                    borderWidth: 1,
                    borderColor: 'rgba(255,255,255,0.06)',
                    minWidth: '46%',
                    flexGrow: 1,
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ color: theme.ink, fontWeight: '700', fontSize: 13 }}>{tool.label}</Text>
                </PressScale>
              ))}
            </View>
            <Text style={{ color: theme.muted, fontSize: 12, marginTop: 14 }}>
              {memories.length === 1 ? '1 memory saved' : `${memories.length} memories saved`}
            </Text>
            <PressScale
              accessibilityRole="button"
              onPress={() => setShowTools(false)}
              style={{
                marginTop: 14,
                minHeight: 48,
                borderRadius: 24,
                backgroundColor: theme.card,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ color: theme.ink, fontWeight: '700' }}>Close</Text>
            </PressScale>
          </View>
        </View>
      </Modal>

      <Modal visible={showMemory} animationType="slide" transparent onRequestClose={() => setShowMemory(false)}>
        <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.55)' }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => setShowMemory(false)} style={StyleSheet.absoluteFill} />
          <View
            style={{
              maxHeight: '70%',
              backgroundColor: theme.background,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              padding: 20,
              paddingBottom: Math.max(insets.bottom, 20),
            }}
          >
            <Text style={{ color: theme.ink, fontSize: 22, fontWeight: '900', fontStyle: 'italic' }}>Coach memory</Text>
            <Text style={{ color: theme.muted, marginTop: 6, marginBottom: 14, lineHeight: 19 }}>
              Facts remembered from your profile and conversations. Used to personalize coaching.
            </Text>
            <ScrollView>
              {memories.length === 0 ? (
                <Text style={{ color: theme.muted }}>No memories yet. Chat naturally and I’ll remember preferences.</Text>
              ) : (
                memories.map((memory) => (
                  <View
                    key={memory.id}
                    style={{
                      backgroundColor: theme.card,
                      borderRadius: 18,
                      padding: 14,
                      marginBottom: 8,
                    }}
                  >
                    <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1 }}>
                      {memory.kind.toUpperCase()} · {memory.source}
                    </Text>
                    <Text style={{ color: theme.ink, marginTop: 6, fontWeight: '700' }}>
                      {readableWeekKeys(memory.key.replace(/(\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2})/, ' $1')).replace(/_/g, ' ')}
                    </Text>
                    <Text style={{ color: theme.muted, marginTop: 4, lineHeight: 19 }}>{readableWeekKeys(memory.value)}</Text>
                  </View>
                ))
              )}
            </ScrollView>
            <PressScale
              accessibilityRole="button"
              onPress={() => setShowMemory(false)}
              style={{
                marginTop: 12,
                minHeight: 48,
                borderRadius: 24,
                backgroundColor: theme.primary,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ color: theme.onPrimary, fontWeight: '800' }}>Done</Text>
            </PressScale>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingBottom: 14,
  },
  edgeBackHit: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 28,
    zIndex: 40,
  },
  coachHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  coachHeaderCopy: {
    flex: 1,
    minWidth: 0,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  headerChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  emptyWrap: {
    paddingTop: 8,
    paddingBottom: 16,
  },
});

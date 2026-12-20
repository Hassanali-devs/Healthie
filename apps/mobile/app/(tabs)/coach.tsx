import type { CoachBriefAction } from '@flex/fitness-engine';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Keyboard, KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { chatStarters, layoutChat, type ChatRow } from '@/src/data/coachChat';
import { todayISO, weekdayIndex } from '@/src/data/dates';
import { cine, Fade } from '@/src/run/components/Cinematic';
import { useApp } from '@/src/state/app';
import { ChatHeader } from '@/src/ui/coach/ChatHeader';
import { ChatMessage } from '@/src/ui/coach/ChatMessage';
import { CoachBriefCard } from '@/src/ui/coach/CoachBriefCard';
import { MemorySheet, ShortcutsSheet } from '@/src/ui/coach/CoachSheets';
import { Composer } from '@/src/ui/coach/Composer';
import { ConsentPanel } from '@/src/ui/coach/ConsentPanel';
import { TypingDots } from '@/src/ui/coach/TypingDots';
import { useCoachChat } from '@/src/ui/coach/useCoachChat';
import { PressScale, enterUp } from '@/src/ui/motion';
import { ResponsiveShell } from '@/src/ui/responsive';
import { formatWeight, unitsOf } from '@/src/units/prefs';

const TAB_BAR_HEIGHT = 88;

function leave() {
  Keyboard.dismiss();
  if (router.canGoBack()) router.back();
  else router.replace('/(tabs)/today');
}

const openBrief = (action: CoachBriefAction | null | undefined) => action && router.push(action.href as never);

export default function Coach() {
  const insets = useSafeAreaInsets();
  const { profile, plan } = useApp();
  const { rows, doing, allowed, problems, brief, looks, say, sayAloud, decide, tap, takeBack, loadOlder } = useCoachChat();
  const list = useRef<FlatList<ChatRow>>(null);
  const [keyboardUp, setKeyboardUp] = useState(false);
  const [sheet, setSheet] = useState<'shortcuts' | 'memory' | null>(null);
  /** They said no before and are looking at the question again. */
  const [askAgain, setAskAgain] = useState(false);
  const [canGoBack, setCanGoBack] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setCanGoBack(router.canGoBack());
      return () => {
        Keyboard.dismiss();
        setKeyboardUp(false);
      };
    }, []),
  );

  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const up = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setKeyboardUp(true));
    const down = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboardUp(false));
    return () => {
      up.remove();
      down.remove();
    };
  }, []);

  // Tabs swallow the native stack edge-swipe, so a drag from the left edge does what the back button does.
  const edgeSwipe = useMemo(
    () =>
      Gesture.Pan()
        .enabled(canGoBack)
        .activeOffsetX(18)
        .failOffsetY([-24, 24])
        .onEnd((event) => {
          'worklet';
          if (event.translationX > 56 || event.velocityX > 520) runOnJS(leave)();
        }),
    [canGoBack],
  );

  const today = todayISO();
  const newestFirst = useMemo(() => layoutChat(rows ?? [], today).reverse(), [rows, today]);
  const session = plan?.plan.days.find((day) => day.weekday === weekdayIndex(today));
  const status =
    doing === 'typing'
      ? 'typing…'
      : doing === 'listening'
        ? 'listening to your voice note…'
        : !session
          ? 'Here when you need me'
          : session.kind === 'rest'
            ? 'Rest day today'
            : `Today: ${session.label}, ${session.minutes} min`;

  const replies = useMemo(() => {
    const last = rows?.at(-1);
    if (!rows || doing || allowed == null) return [];
    if (last?.role === 'coach' && last.meta?.quickReplies?.length) return last.meta.quickReplies;
    if (rows.some((row) => row.role === 'user')) return [];
    return chatStarters({
      hour: new Date().getHours(),
      today: session?.kind ?? null,
      target: profile?.targetWeightKg ? formatWeight(profile.targetWeightKg, unitsOf(profile).weightUnit) : null,
      goal: profile?.goal ?? null,
    });
  }, [rows, doing, allowed, session?.kind, profile]);

  const toLatest = useCallback(() => list.current?.scrollToOffset({ offset: 0, animated: true }), []);
  const send = useCallback(
    (text: string) => {
      void say(text);
      toLatest();
    },
    [say, toLatest],
  );
  const renderItem = useCallback(
    ({ item }: { item: ChatRow }) => <ChatMessage row={item} looks={looks} problems={problems} onTap={tap} onUndo={takeBack} />,
    [looks, problems, tap, takeBack],
  );

  async function answerConsent(next: boolean) {
    setAskAgain(false);
    await decide(next);
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {canGoBack ? (
        <GestureDetector gesture={edgeSwipe}>
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.edge} />
        </GestureDetector>
      ) : null}
      <ChatHeader
        status={status}
        slim={keyboardUp}
        onBack={canGoBack ? leave : null}
        onOpen={() => {
          Keyboard.dismiss();
          setSheet('memory');
        }}
      />

      <ResponsiveShell style={styles.fill}>
        <FlatList
          ref={list}
          inverted
          data={newestFirst}
          keyExtractor={(row) => row.message.id}
          renderItem={renderItem}
          onEndReached={loadOlder}
          onEndReachedThreshold={0.5}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.chat}
          // The list runs from the bottom up, so this sits under the newest message.
          ListHeaderComponent={
            <View>
              {doing === 'typing' ? (
                <Animated.View entering={enterUp()} style={styles.typing}>
                  <TypingDots />
                </Animated.View>
              ) : null}
              {replies.length ? (
                <View style={styles.replies}>
                  {replies.map((reply, index) => (
                    <Animated.View key={reply} entering={enterUp(index)}>
                      <PressScale accessibilityRole="button" accessibilityHint="Sends this" sense="commit" onPress={() => send(reply)} style={styles.reply}>
                        <Text style={styles.replyText}>{reply}</Text>
                      </PressScale>
                    </Animated.View>
                  ))}
                </View>
              ) : null}
            </View>
          }
          ListFooterComponent={
            brief && rows ? (
              <CoachBriefCard brief={brief} inChat onOpenItem={(item) => openBrief(item.action)} onOpenAction={() => openBrief(brief.nextAction)} />
            ) : undefined
          }
        />
        <Fade id="chatTop" stops={[[0, '#000000', 1], [1, '#000000', 0]]} style={styles.topFade} />
        <Fade id="chatBottom" stops={[[0, '#000000', 0], [1, '#000000', 1]]} style={styles.bottomFade} />
      </ResponsiveShell>

      <ResponsiveShell style={[styles.foot, { paddingBottom: keyboardUp ? 10 : Math.max(insets.bottom, 12) + TAB_BAR_HEIGHT + 12 }]}>
        {allowed === undefined ? (
          <View style={styles.waiting} />
        ) : allowed === null || askAgain ? (
          <ConsentPanel onDecide={(next) => void answerConsent(next)} />
        ) : (
          <>
            {allowed ? null : (
              <PressScale accessibilityRole="button" onPress={() => setAskAgain(true)} style={styles.basic}>
                <Text style={styles.basicText}>
                  These are basic answers from your phone. <Text style={styles.basicLink}>Turn on AI answers</Text>
                </Text>
              </PressScale>
            )}
            <Composer
              canTalk={allowed}
              onSend={send}
              onVoice={(draft) => {
                void sayAloud(draft);
                toLatest();
              }}
              onMore={() => setSheet('shortcuts')}
              onFocus={toLatest}
            />
          </>
        )}
      </ResponsiveShell>

      <ShortcutsSheet open={sheet === 'shortcuts'} onClose={() => setSheet(null)} onMemory={() => setSheet('memory')} sex={profile?.sex} plan={plan?.plan ?? null} />
      <MemorySheet open={sheet === 'memory'} onClose={() => setSheet(null)} allowed={!!allowed} onDecide={(next) => void answerConsent(next)} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000000' },
  fill: { flex: 1 },
  edge: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 28, zIndex: 40 },
  // Inverted, so paddingTop is the space under the newest message.
  chat: { paddingTop: 14, paddingBottom: 24 },
  topFade: { bottom: undefined, height: 22 },
  bottomFade: { top: undefined, height: 14 },
  typing: { alignSelf: 'flex-start', marginBottom: 12, paddingHorizontal: 17, paddingVertical: 11, borderRadius: 22, borderBottomLeftRadius: 6, backgroundColor: '#1B2021' },
  replies: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8, paddingBottom: 10 },
  reply: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 22, borderWidth: 1.5, borderColor: 'rgba(199,255,50,0.6)' },
  replyText: { color: cine.lime, fontSize: 15, lineHeight: 20, fontWeight: '700' },
  foot: { paddingTop: 8 },
  waiting: { height: 48 },
  basic: { minHeight: 40, justifyContent: 'center', marginBottom: 4 },
  basicText: { color: cine.soft, fontSize: 14, lineHeight: 19 },
  basicLink: { color: cine.lime, fontWeight: '800' },
});

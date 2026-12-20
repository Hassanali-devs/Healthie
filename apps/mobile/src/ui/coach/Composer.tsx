import { useEffect, useState } from 'react';
import { Keyboard, Platform, StyleSheet, TextInput, View, type TextInputKeyPressEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { formatVoiceDuration, liveActivities } from '@/src/liveActivities';
import { cine } from '@/src/run/components/Cinematic';
import { PressScale } from '@/src/ui/motion';
import { HoldToTalkMic, RecordingStrip, type VoiceDraft } from './CoachVoiceRecorder';

/** Where they write or say something. It never locks, so they can send another thought while the coach is typing. */
export function Composer({
  canTalk,
  onSend,
  onVoice,
  onMore,
  onFocus,
}: {
  /** Voice notes need the AI permission to be written out. */
  canTalk: boolean;
  onSend: (text: string) => void;
  onVoice: (draft: VoiceDraft) => void;
  onMore: () => void;
  onFocus: () => void;
}) {
  const [text, setText] = useState('');
  const [recording, setRecording] = useState(false);
  const [recordedMs, setRecordedMs] = useState(0);
  const ready = !!text.trim();

  useEffect(() => {
    if (!recording) {
      // Also clears one left behind when the app was closed mid-recording.
      void liveActivities.endVoice(true);
      return;
    }
    const started = Date.now();
    void liveActivities.startVoice({ title: 'Recording', durationLabel: '0:00', detail: 'Hold to talk' });
    const tick = setInterval(() => {
      const ms = Date.now() - started;
      setRecordedMs(ms);
      void liveActivities.updateVoice({ title: 'Recording', durationLabel: formatVoiceDuration(ms), detail: 'Hold to talk' });
    }, 100);
    return () => {
      clearInterval(tick);
      setRecordedMs(0);
      void liveActivities.endVoice(true);
    };
  }, [recording]);

  function send() {
    if (!ready) return;
    onSend(text);
    setText('');
  }

  function sendOnEnter(event: TextInputKeyPressEvent) {
    const native = event.nativeEvent as { key: string; shiftKey?: boolean; isComposing?: boolean };
    if (native.key !== 'Enter' || native.shiftKey || native.isComposing) return;
    event.preventDefault();
    send();
  }

  return (
    <View style={styles.row}>
      {recording ? (
        <RecordingStrip durationMs={recordedMs} />
      ) : (
        <>
          <PressScale
            accessibilityRole="button"
            accessibilityLabel="Shortcuts"
            onPress={() => {
              Keyboard.dismiss();
              onMore();
            }}
            style={styles.more}
          >
            <Glyph d="M12 5v14M5 12h14" color={cine.ink} />
          </PressScale>
          <TextInput
            accessibilityLabel="Message your coach"
            value={text}
            onChangeText={setText}
            placeholder="Message"
            placeholderTextColor={cine.muted}
            multiline
            maxLength={2000}
            onFocus={onFocus}
            // With a real keyboard Enter sends and Shift+Enter starts a new line. On a phone, return is a new line.
            onKeyPress={Platform.OS === 'web' ? sendOnEnter : undefined}
            style={styles.input}
          />
        </>
      )}
      {canTalk && !ready ? (
        <HoldToTalkMic
          recording={recording}
          onRecordingChange={(active) => {
            if (active) Keyboard.dismiss();
            setRecording(active);
          }}
          onRecorded={onVoice}
        />
      ) : (
        <PressScale
          accessibilityRole="button"
          accessibilityLabel="Send"
          accessibilityState={{ disabled: !ready }}
          disabled={!ready}
          sense="commit"
          onPress={send}
          style={[styles.send, !ready && styles.off]}
        >
          <Glyph d="M12 19V5M5.5 11.5 12 5l6.5 6.5" color={ready ? '#050708' : cine.muted} />
        </PressScale>
      )}
    </View>
  );
}

function Glyph({ d, color }: { d: string; color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path d={d} stroke={color} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  more: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1B2021' },
  input: {
    flex: 1,
    minHeight: 48,
    maxHeight: 132,
    borderRadius: 24,
    backgroundColor: '#1B2021',
    color: cine.ink,
    fontSize: 16,
    lineHeight: 21,
    paddingHorizontal: 17,
    paddingTop: 13,
    paddingBottom: 13,
  },
  send: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: cine.lime },
  // PressScale animates opacity itself, so an empty box shows as grey rather than faded.
  off: { backgroundColor: '#1B2021' },
});

import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { useEffect, useRef } from 'react';
import { Text, View } from 'react-native';
import { sense } from '@/src/sense';
import { Icon } from '@/src/ui/kit';
import { PressScale } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';

const MAX_SECONDS = 90;
const MIN_MS = 450;

export type VoiceDraft = {
  uri: string;
  durationMs: number;
};

function formatSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

/**
 * Hold-to-record control. Release sends; cancel stops without sending.
 * While `blocked`, touching it records nothing and calls `onBlocked`, so the screen can ask permission first.
 */
export function HoldToTalkMic({
  disabled,
  blocked,
  onBlocked,
  recording,
  onRecordingChange,
  onRecorded,
}: {
  disabled?: boolean;
  blocked?: boolean;
  onBlocked?: () => void;
  recording: boolean;
  onRecordingChange: (active: boolean) => void;
  onRecorded: (draft: VoiceDraft) => void;
}) {
  const theme = useTheme();
  const recorder = useAudioRecorder({
    ...RecordingPresets.HIGH_QUALITY,
    isMeteringEnabled: true,
  });
  const state = useAudioRecorderState(recorder, 100);
  const startedAt = useRef(0);
  const activeRef = useRef(false);
  const holdingRef = useRef(false);
  const autoStopRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (autoStopRef.current) clearTimeout(autoStopRef.current);
      void stopQuiet();
    };
  }, [recorder]);

  async function stopQuiet() {
    try {
      if (recorder.isRecording) await recorder.stop();
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
        shouldPlayInBackground: false,
        interruptionMode: 'mixWithOthers',
      });
    } catch {
      // ignore
    }
  }

  async function begin() {
    if (disabled || activeRef.current) return;
    holdingRef.current = true;
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        holdingRef.current = false;
        sense.play('error');
        return;
      }
      if (!holdingRef.current) return;

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
        shouldPlayInBackground: false,
        interruptionMode: 'doNotMix',
        shouldRouteThroughEarpiece: false,
      });
      if (!holdingRef.current) return;

      await recorder.prepareToRecordAsync();
      if (!holdingRef.current) {
        await stopQuiet();
        return;
      }
      recorder.record();
      activeRef.current = true;
      startedAt.current = Date.now();
      onRecordingChange(true);
      sense.play('select');
      if (autoStopRef.current) clearTimeout(autoStopRef.current);
      autoStopRef.current = setTimeout(() => {
        void finish(true);
      }, MAX_SECONDS * 1000);
    } catch {
      activeRef.current = false;
      holdingRef.current = false;
      onRecordingChange(false);
      sense.play('error');
    }
  }

  async function finish(send: boolean) {
    holdingRef.current = false;
    if (!activeRef.current) {
      onRecordingChange(false);
      return;
    }
    activeRef.current = false;
    if (autoStopRef.current) {
      clearTimeout(autoStopRef.current);
      autoStopRef.current = null;
    }
    const elapsed = Math.max(state.durationMillis || 0, Date.now() - startedAt.current);
    try {
      if (recorder.isRecording) await recorder.stop();
      const uri = recorder.uri;
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
        shouldPlayInBackground: false,
        interruptionMode: 'mixWithOthers',
      });
      onRecordingChange(false);
      if (!send || !uri || elapsed < MIN_MS) {
        sense.play('select');
        return;
      }
      sense.play('commit');
      onRecorded({ uri, durationMs: Math.max(MIN_MS, Math.round(elapsed)) });
    } catch {
      onRecordingChange(false);
      sense.play('error');
    }
  }

  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={recording ? 'Release to send voice note' : 'Hold to record voice note'}
      disabled={disabled}
      sense="none"
      delayLongPress={0}
      onPressIn={() => {
        if (blocked) {
          onBlocked?.();
          return;
        }
        void begin();
      }}
      onPressOut={() => {
        if (blocked) return;
        void finish(true);
      }}
      style={{
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: recording ? '#FF4D4D' : theme.card,
        borderWidth: 1,
        borderColor: recording ? 'rgba(255,77,77,0.55)' : 'rgba(255,255,255,0.08)',
        opacity: disabled ? 0.45 : 1,
        transform: [{ scale: recording ? 1.06 : 1 }],
      }}
    >
      <Icon name="mic" color={recording ? '#fff' : theme.primary} size={22} />
    </PressScale>
  );
}

export function RecordingStrip({ durationMs }: { durationMs: number }) {
  const theme = useTheme();
  return (
    <View
      style={{
        flex: 1,
        minHeight: 48,
        borderRadius: 24,
        backgroundColor: theme.card,
        borderWidth: 1,
        borderColor: 'rgba(255,77,77,0.35)',
        paddingHorizontal: 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
      }}
    >
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: '#FF4D4D' }} />
      <Text style={{ color: theme.ink, fontWeight: '800', fontSize: 14, flex: 1 }}>
        Release to send · {formatSec(durationMs / 1000)}
      </Text>
      <Text style={{ color: theme.muted, fontSize: 12, fontWeight: '600' }}>Hold</Text>
    </View>
  );
}

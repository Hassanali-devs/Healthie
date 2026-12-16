import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { sense } from '@/src/sense';
import { Icon } from '@/src/ui/kit';
import { PressScale } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';

function formatMs(ms: number | null | undefined): string {
  const total = Math.max(0, Math.round((ms ?? 0) / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function VoiceNoteBubble({
  uri,
  durationMs,
  transcript,
  mine,
}: {
  uri: string;
  durationMs?: number | null;
  transcript?: string;
  mine: boolean;
}) {
  const theme = useTheme();
  const playerRef = useRef<AudioPlayer | null>(null);
  const [playing, setPlaying] = useState(false);
  const ink = mine ? theme.onPrimary : theme.ink;
  const muted = mine ? 'rgba(0,0,0,0.55)' : theme.muted;

  useEffect(() => {
    return () => {
      try {
        playerRef.current?.remove();
      } catch {
        // ignore
      }
      playerRef.current = null;
    };
  }, []);

  async function toggle() {
    try {
      if (playing && playerRef.current) {
        playerRef.current.pause();
        setPlaying(false);
        return;
      }

      await setAudioModeAsync({
        playsInSilentMode: true,
        allowsRecording: false,
        shouldPlayInBackground: false,
        interruptionMode: 'duckOthers',
      });

      if (!playerRef.current) {
        playerRef.current = createAudioPlayer({ uri }, { updateInterval: 250 });
      } else {
        await playerRef.current.seekTo(0);
      }

      sense.play('select');
      playerRef.current.play();
      setPlaying(true);

      const started = Date.now();
      const expected = durationMs && durationMs > 0 ? durationMs : 30_000;
      const watch = setInterval(() => {
        const p = playerRef.current;
        if (!p) {
          clearInterval(watch);
          return;
        }
        const done = !p.playing && Date.now() - started > 400;
        const overtime = Date.now() - started > expected + 800;
        if (done || overtime) {
          clearInterval(watch);
          setPlaying(false);
        }
      }, 200);
    } catch {
      setPlaying(false);
      sense.play('error');
    }
  }

  return (
    <View style={{ gap: 8, minWidth: 168 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <PressScale
          accessibilityRole="button"
          accessibilityLabel={playing ? 'Pause voice note' : 'Play voice note'}
          sense="select"
          onPress={() => {
            void toggle();
          }}
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: mine ? 'rgba(0,0,0,0.14)' : 'rgba(199,255,50,0.16)',
          }}
        >
          <Icon name={playing ? 'pause' : 'play'} color={mine ? theme.onPrimary : theme.primary} size={18} />
        </PressScale>
        <View style={{ flex: 1, gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 18 }}>
            {[0.35, 0.7, 0.45, 0.9, 0.55, 0.8, 0.4, 0.65, 0.5, 0.75].map((h, i) => (
              <View
                key={i}
                style={{
                  width: 3,
                  height: 18 * h,
                  borderRadius: 2,
                  backgroundColor: mine ? 'rgba(0,0,0,0.35)' : 'rgba(199,255,50,0.55)',
                  opacity: playing ? 1 : 0.75,
                }}
              />
            ))}
          </View>
          <Text style={{ color: muted, fontSize: 11, fontWeight: '700' }}>{formatMs(durationMs)}</Text>
        </View>
      </View>
      {transcript ? (
        <Text style={{ color: ink, lineHeight: 19, fontSize: 14 }}>{transcript}</Text>
      ) : null}
    </View>
  );
}

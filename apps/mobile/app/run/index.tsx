import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  Alert,
  type ImageSourcePropType,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { runPhotosFor } from '@/src/run/assets';
import {
  CinematicPhoto,
  cine,
  Eyebrow,
  Fade,
  Glass,
  Glow,
  Vignette,
} from '@/src/run/components/Cinematic';
import { RunMark } from '@/src/run/components/RunMark';
import { getActiveRun } from '@/src/run/db';
import { formatClockHms, formatDistance } from '@/src/run/metrics';
import { unitsOf } from '@/src/units/prefs';
import { useRunStore } from '@/src/run/store';
import type { RunSession } from '@/src/run/types';
import { useApp } from '@/src/state/app';
import { PressScale } from '@/src/ui/motion';

export default function RunHub() {
  const insets = useSafeAreaInsets();
  const { width: winW, height: winH } = useWindowDimensions();
  const { db, account, profile } = useApp();
  const runPhotos = runPhotosFor(profile?.sex);
  const unit = unitsOf(profile).distanceUnit;
  const [activeRun, setActiveRun] = useState<RunSession | null>(null);
  const status = useRunStore((s) => s.status);
  const liveKind = useRunStore((s) => s.kind);
  const liveWorkout = useRunStore((s) => s.workout);
  const distanceM = useRunStore((s) => s.distanceM);
  const durationMs = useRunStore((s) => s.durationMs);

  const load = useCallback(async () => {
    if (!db || !account) return;
    const active = await getActiveRun(db, account.id);
    setActiveRun(active);
  }, [db, account]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const back = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/today');
  };

  const heroH = Math.round(Math.min(Math.max(winH * 0.38, 280), 360));
  const cardW = winW - 32;
  const cardH = Math.round(Math.min(Math.max(winH * 0.22, 168), 200));
  const inMemory = status === 'active' || status === 'paused';
  const hasLive = !!activeRun || inMemory;
  const paused = status === 'paused';
  const liveIndoor = (inMemory ? liveKind : activeRun?.kind) === 'indoor';
  const liveName = (inMemory ? liveWorkout : activeRun?.workout)?.name ?? (liveIndoor ? 'Indoor run' : 'Outdoor run');

  return (
    <View style={styles.root}>
      <ScrollView
        bounces
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) + 12 }}
      >
        <View style={{ height: heroH }}>
          <CinematicPhoto source={runPhotos.runnerBack} width={winW} height={heroH} focusY={0.42} />
          <Fade
            id="hubFade"
            stops={[
              [0, '#06090A', 0.5],
              [0.28, '#06090A', 0.1],
              [0.72, '#06090A', 0.72],
              [1, '#06090A', 1],
            ]}
          />
          <Vignette id="hubVig" strength={0.5} />

          <View style={[styles.heroTop, { paddingTop: insets.top + 8 }]}>
            <PressScale accessibilityRole="button" accessibilityLabel="Back" onPress={back} style={styles.roundBtn}>
              <RunMark name="back" tone="white" size={18} />
            </PressScale>
            <PressScale
              accessibilityRole="button"
              accessibilityLabel="Run log"
              onPress={() => router.push('/run/log')}
              style={styles.roundBtn}
            >
              <RunMark name="history" tone="white" size={18} />
            </PressScale>
          </View>

          <View style={styles.heroCopy}>
            <Eyebrow color={cine.soft}>FLEX · Running</Eyebrow>
            <Text style={styles.brand}>Run</Text>
            <Text style={styles.subtitle}>Outdoor or indoor. Pick one.</Text>
          </View>
        </View>

        <View style={styles.body}>
          {hasLive ? (
            <PressScale accessibilityRole="button" sense="commit" onPress={() => router.push('/run/active')}>
              <Glass tone="lime" style={styles.liveCard}>
                <Glow id="hubLiveGlow" color={paused ? cine.amber : cine.lime} cx={0} cy={0.5} r={0.9} opacity={0.18} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.liveHint, { color: paused ? cine.amber : cine.lime }]}>
                    {paused ? `${liveName} paused` : `${liveName} in progress`}
                  </Text>
                  {inMemory ? (
                    <Text style={styles.liveStats}>
                      {formatDistance(distanceM, unit)}
                      <Text style={styles.liveUnit}> {unit.toUpperCase()}</Text>
                      <Text style={styles.liveTime}>  ·  {formatClockHms(durationMs)}</Text>
                    </Text>
                  ) : (
                    <Text style={styles.liveTime}>Tap to return</Text>
                  )}
                </View>
                <View style={[styles.liveCta, { backgroundColor: paused ? cine.amber : cine.lime }]}>
                  <RunMark name="chevron" tone="white" size={16} style={{ tintColor: '#050708' }} />
                </View>
              </Glass>
            </PressScale>
          ) : null}

          <ModePoster
            width={cardW}
            height={cardH}
            source={runPhotos.runnerBack}
            focusY={0.4}
            accent={cine.lime}
            title="Outdoor"
            subtitle="Easy, hills, intervals and more"
            cta="Choose"
            onPress={() => router.push(hasLive ? '/run/active' : '/run/library')}
          />

          <ModePoster
            width={cardW}
            height={cardH}
            source={runPhotos.runnerIndoor}
            focusY={0.45}
            accent={cine.cyan}
            title="Indoor"
            subtitle="Guided treadmill runs and walks"
            cta="Choose"
            onPress={() => router.push(hasLive ? '/run/active' : { pathname: '/run/library', params: { kind: 'indoor' } })}
          />

          <View style={styles.footerLinks}>
            <PressScale accessibilityRole="button" onPress={() => router.push('/run/log')} style={styles.footerLink}>
              <Text style={styles.footerText}>Run Log</Text>
            </PressScale>
            <Text style={styles.footerDot}>·</Text>
            <PressScale
              accessibilityRole="button"
              onPress={() => router.push('/run/achievements')}
              style={styles.footerLink}
            >
              <Text style={styles.footerText}>Achievements</Text>
            </PressScale>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function ModePoster({
  width,
  height,
  source,
  focusY,
  accent,
  title,
  subtitle,
  cta,
  dimmed,
  onPress,
}: {
  width: number;
  height: number;
  source: ImageSourcePropType;
  focusY: number;
  accent: string;
  title: string;
  subtitle: string;
  cta: string;
  dimmed?: boolean;
  onPress: () => void;
}) {
  return (
    <PressScale accessibilityRole="button" sense="commit" onPress={onPress} style={[styles.poster, { height, opacity: dimmed ? 0.92 : 1 }]}>
      <CinematicPhoto source={source} width={width} height={height} focusY={focusY} opacity={dimmed ? 0.75 : 1} />
      <Fade
        id={`posterFade${title}`}
        direction="horizontal"
        stops={[
          [0, '#06090A', 0.92],
          [0.48, '#06090A', 0.55],
          [0.82, '#06090A', 0.12],
          [1, '#06090A', 0.04],
        ]}
      />
      <Fade
        id={`posterFloor${title}`}
        stops={[
          [0, '#06090A', 0],
          [0.55, '#06090A', 0.1],
          [1, '#06090A', 0.55],
        ]}
      />
      <View style={[styles.posterEdge, { backgroundColor: accent }]} />
      <View style={styles.posterCopy}>
        <Eyebrow color={accent}>{dimmed ? 'Coming soon' : title === 'Indoor' ? 'No GPS needed' : 'GPS route'}</Eyebrow>
        <Text style={styles.posterTitle}>{title}</Text>
        <Text style={styles.posterSub}>{subtitle}</Text>
      </View>
      <View style={[styles.posterCta, { backgroundColor: accent }]}>
        <Text style={styles.posterCtaText}>{cta}</Text>
      </View>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: cine.base },
  heroTop: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    paddingHorizontal: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  roundBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(6,9,10,0.42)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  heroCopy: { position: 'absolute', left: 22, right: 22, bottom: 28 },
  brand: {
    color: cine.ink,
    fontSize: 64,
    lineHeight: 68,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -2.2,
    marginTop: 4,
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowRadius: 16,
  },
  subtitle: { color: cine.soft, fontSize: 15, fontWeight: '600', marginTop: 2 },
  body: { paddingHorizontal: 16, marginTop: -8, gap: 12 },
  liveCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
  },
  liveHint: { fontSize: 12, fontWeight: '800', letterSpacing: 0.4, marginBottom: 4 },
  liveStats: {
    color: cine.ink,
    fontSize: 28,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -0.8,
    fontVariant: ['tabular-nums'],
  },
  liveUnit: { fontSize: 12, fontStyle: 'normal', color: cine.lime, letterSpacing: 1.4 },
  liveTime: { fontSize: 15, fontStyle: 'normal', color: cine.soft, fontWeight: '800', fontVariant: ['tabular-nums'] },
  liveCta: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  poster: {
    borderRadius: 26,
    overflow: 'hidden',
    backgroundColor: '#06090A',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cine.hairline,
  },
  posterEdge: {
    position: 'absolute',
    left: 0,
    top: 22,
    bottom: 22,
    width: 3,
    borderRadius: 2,
  },
  posterCopy: {
    position: 'absolute',
    left: 20,
    right: 110,
    bottom: 18,
  },
  posterTitle: {
    color: cine.ink,
    fontSize: 34,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -0.8,
    marginTop: 4,
  },
  posterSub: { color: cine.soft, fontSize: 13, fontWeight: '600', marginTop: 2 },
  posterCta: {
    position: 'absolute',
    right: 16,
    bottom: 18,
    height: 36,
    paddingHorizontal: 16,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  posterCtaText: { color: '#050708', fontWeight: '900', fontSize: 13, letterSpacing: 0.4 },
  footerLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    marginTop: 10,
    paddingVertical: 8,
  },
  footerLink: { paddingVertical: 6, paddingHorizontal: 4 },
  footerText: { color: cine.muted, fontWeight: '700', fontSize: 13, letterSpacing: 0.3 },
  footerDot: { color: cine.faint, fontSize: 16 },
});

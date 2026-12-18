import { StyleSheet, Text, View } from 'react-native';
import { PressScale } from '@/src/ui/motion';
import { cine } from './Cinematic';
import { RunMark } from './RunMark';

export function LiveControlDock({
  locked,
  paused,
  onToggleLock,
  onPrimary,
  onStop,
}: {
  locked: boolean;
  paused: boolean;
  onToggleLock: () => void;
  onPrimary: () => void;
  onStop: () => void;
}) {
  const accent = paused ? cine.amber : cine.lime;
  return (
    <View style={styles.dock}>
      <View style={styles.sideWrap}>
        <PressScale
          accessibilityRole="button"
          accessibilityLabel={locked ? 'Unlock controls' : 'Lock controls'}
          onPress={onToggleLock}
          style={[styles.side, locked ? { borderColor: cine.hairlineLime, backgroundColor: cine.limeSoft } : null]}
        >
          <RunMark name={locked ? 'unlock' : 'lock'} tone={locked ? 'lime' : 'white'} size={20} />
        </PressScale>
        <Text style={styles.caption}>{locked ? 'Locked' : 'Lock'}</Text>
      </View>

      <View style={[styles.halo, { borderColor: `${accent}33`, opacity: locked ? 0.45 : 1 }]}>
        <PressScale
          accessibilityRole="button"
          accessibilityLabel={paused ? 'Resume' : 'Pause'}
          sense="commit"
          disabled={locked}
          onPress={onPrimary}
          style={[styles.primary, { backgroundColor: accent, shadowColor: accent }]}
        >
          <RunMark name={paused ? 'play' : 'pause'} tone="white" size={28} style={{ tintColor: '#050708' }} />
        </PressScale>
      </View>

      <View style={styles.sideWrap}>
        <PressScale
          accessibilityRole="button"
          accessibilityLabel="Finish run"
          disabled={locked}
          onPress={onStop}
          style={[styles.side, { opacity: locked ? 0.45 : 1 }]}
        >
          <RunMark name="stop" tone="white" size={18} />
        </PressScale>
        <Text style={styles.caption}>Finish</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 30,
    marginTop: 8,
  },
  sideWrap: { alignItems: 'center', gap: 6 },
  side: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cine.hairline,
  },
  caption: { color: cine.muted, fontSize: 10, fontWeight: '800', letterSpacing: 1.2, textTransform: 'uppercase' },
  halo: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.6,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 0 },
  },
});

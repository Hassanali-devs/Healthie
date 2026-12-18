import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { persistSensePrefs, sense, setCachedSensePrefs, useSensePrefs } from '../sense';
import { useApp } from '../state/app';
import { PressScale } from '../ui/motion';
import { voiceCoach } from './coach';

const SPEAKER = 'M4 9.5h3.5L12 5.5v13l-4.5-4H4z';
const WAVES = 'M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11';
const SLASH = 'M16 9.5l5 5M21 9.5l-5 5';

/** Mute / unmute FLEX Voice. The choice is saved with Sense preferences, so it sticks across sessions. */
export function VoiceToggle({ size = 40, color = '#FFFFFF', style }: { size?: number; color?: string; style?: StyleProp<ViewStyle> }) {
  const { db, account } = useApp();
  const prefs = useSensePrefs();
  const on = prefs.voiceCoach;

  function toggle() {
    const next = { ...prefs, voiceCoach: !on };
    setCachedSensePrefs(next);
    void sense.play('tap');
    if (db && account) void persistSensePrefs(db, account.id, next).catch(() => undefined);
    if (!on) voiceCoach.cue('unmuted');
  }

  const glyph = Math.round(size * 0.5);
  return (
    <PressScale
      accessibilityRole="switch"
      accessibilityLabel="Coach voice"
      accessibilityState={{ checked: on }}
      accessibilityHint={on ? 'Mutes the spoken coach' : 'Turns the spoken coach back on'}
      onPress={toggle}
      hitSlop={8}
      scaleTo={0.92}
      style={[styles.circle, { width: size, height: size, borderRadius: size / 2 }, on ? null : styles.off, style]}
    >
      <Svg width={glyph} height={glyph} viewBox="0 0 24 24" fill="none">
        <Path d={SPEAKER} stroke={color} strokeWidth={2} strokeLinejoin="round" fill={on ? color : 'none'} />
        <Path d={on ? WAVES : SLASH} stroke={color} strokeWidth={2.2} strokeLinecap="round" opacity={on ? 1 : 0.85} />
      </Svg>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.38)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.24)',
  },
  off: { backgroundColor: 'rgba(0,0,0,0.55)', borderColor: 'rgba(255,255,255,0.12)', opacity: 0.8 },
});

import { Platform, StyleSheet, Text } from 'react-native';
import Animated from 'react-native-reanimated';
import { cine } from '@/src/run/components/Cinematic';
import { Button } from '@/src/ui/kit';
import { PressScale, enterUp } from '@/src/ui/motion';

const HEALTH_APP = Platform.OS === 'android' ? 'Health Connect' : 'Apple Health';

/** Asked once, where the composer goes, before anything leaves the phone. */
export function ConsentPanel({ onDecide }: { onDecide: (allowed: boolean) => void }) {
  return (
    <Animated.View entering={enterUp()} style={styles.panel}>
      <Text accessibilityRole="header" style={styles.title}>Before you two talk</Text>
      <Text style={styles.body}>
        Your coach is an AI. To answer you, FLEX sends your messages and what your coach needs to know (your profile, training,
        meals, and the body and health numbers you’ve typed in) to Anthropic, the company behind that AI. If Anthropic can’t be
        reached, OpenAI answers instead, and OpenAI writes out your voice notes.
      </Text>
      <Text style={styles.body}>Nothing from {HEALTH_APP} is sent, except how long you slept. You can switch this off any time.</Text>
      <Button label="Allow" onPress={() => onDecide(true)} />
      <PressScale accessibilityRole="button" accessibilityHint="Your coach then gives basic answers from this phone only" onPress={() => onDecide(false)} style={styles.later}>
        <Text style={styles.laterText}>Not now</Text>
      </PressScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 10 },
  title: { color: cine.ink, fontSize: 24, lineHeight: 29, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.7 },
  body: { color: cine.soft, fontSize: 15, lineHeight: 21 },
  later: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  laterText: { color: cine.soft, fontSize: 16, fontWeight: '700' },
});

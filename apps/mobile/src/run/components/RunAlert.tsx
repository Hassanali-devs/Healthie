import { StyleSheet, Text, View } from 'react-native';
import { PressScale } from '@/src/ui/motion';
import { cine, Glass } from './Cinematic';

export type RunAlertKind = 'auto' | 'vehicle' | 'treadmill';

const COPY: Record<RunAlertKind, { title: string; body: string }> = {
  auto: { title: 'Paused while you’re stopped', body: 'It starts again when you move.' },
  vehicle: { title: 'Looks like you’re in a vehicle', body: 'Your run is paused and the drive isn’t counted.' },
  treadmill: { title: 'Still on the treadmill?', body: 'Your steps stopped a few minutes ago.' },
};

/** FLEX noticed something about the run and asks; it never ends the run on its own. */
export function RunAlert({ kind, onFinish, onKeep }: { kind: RunAlertKind; onFinish: () => void; onKeep?: () => void }) {
  const copy = COPY[kind];
  return (
    <Glass tone="strong" style={styles.card}>
      <View style={styles.text} accessibilityRole="alert">
        <Text style={styles.title}>{copy.title}</Text>
        <Text style={styles.body}>{copy.body}</Text>
      </View>
      <View style={styles.row}>
        {onKeep ? (
          <PressScale accessibilityRole="button" onPress={onKeep} style={styles.keep}>
            <Text style={styles.keepText}>Keep going</Text>
          </PressScale>
        ) : null}
        <PressScale accessibilityRole="button" onPress={onFinish} style={styles.finish}>
          <Text style={styles.finishText}>Finish run</Text>
        </PressScale>
      </View>
    </Glass>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, gap: 12, marginBottom: 10, borderColor: 'rgba(255,194,119,0.45)', borderWidth: 1 },
  text: { gap: 2 },
  title: { color: cine.ink, fontSize: 16, fontWeight: '900' },
  body: { color: cine.soft, fontSize: 13, fontWeight: '600' },
  row: { flexDirection: 'row', gap: 10 },
  keep: { flex: 1, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.1)' },
  keepText: { color: cine.ink, fontSize: 14, fontWeight: '800' },
  finish: { flex: 1, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: cine.lime },
  finishText: { color: '#050708', fontSize: 14, fontWeight: '900' },
});

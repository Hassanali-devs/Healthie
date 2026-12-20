import { StyleSheet, Text, View } from 'react-native';
import { PressScale } from '../motion';
import { useTheme } from '../theme';

export type ReadinessAnswers = { chestPain: boolean | null; dizzy: boolean | null; supervised: boolean | null };

export const READINESS_QUESTIONS: { key: keyof ReadinessAnswers; text: string }[] = [
  { key: 'chestPain', text: 'Do you get chest pain or tightness when you’re active?' },
  { key: 'dizzy', text: 'Do you get dizzy or faint, or have you passed out, when active?' },
  { key: 'supervised', text: 'Has a doctor said you should only exercise with medical supervision?' },
];

export function readinessComplete(answers: ReadinessAnswers): answers is { chestPain: boolean; dizzy: boolean; supervised: boolean } {
  return answers.chestPain != null && answers.dizzy != null && answers.supervised != null;
}

/** Three yes/no questions asked before hard efforts. A "yes" never blocks; it changes what the coach suggests. */
export function ReadinessQuestions({ answers, onChange }: { answers: ReadinessAnswers; onChange: (next: ReadinessAnswers) => void }) {
  const theme = useTheme();
  return (
    <View style={styles.list}>
      {READINESS_QUESTIONS.map((question) => (
        <View key={question.key} style={styles.item}>
          <Text style={[styles.text, { color: theme.ink }]}>{question.text}</Text>
          <View style={styles.row}>
            {([false, true] as const).map((value) => {
              const picked = answers[question.key] === value;
              return (
                <PressScale
                  key={String(value)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: picked }}
                  onPress={() => onChange({ ...answers, [question.key]: value })}
                  style={[styles.choice, { backgroundColor: picked ? theme.primary : theme.input }]}
                >
                  <Text style={{ color: picked ? theme.onPrimary : theme.ink, fontWeight: '800' }}>{value ? 'Yes' : 'No'}</Text>
                </PressScale>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 16 },
  item: { gap: 8 },
  text: { fontSize: 15, fontWeight: '700', lineHeight: 21 },
  row: { flexDirection: 'row', gap: 10 },
  choice: { flex: 1, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
});

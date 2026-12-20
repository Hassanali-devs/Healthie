import type { BodyCare, GoalPace } from '@flex/fitness-engine';
import { StyleSheet, Text, View } from 'react-native';
import { act } from '../activity/primitives';
import { ReadinessQuestions, type ReadinessAnswers } from './ReadinessQuestions';

export type AssessmentPart = { label: string; why: string };

/**
 * The last step of signup: what the coach made of everything, in kind words, and the plan it built.
 * The three health questions are asked here once, and again only when health details change.
 */
export function CoachAssessment({
  care,
  pace,
  parts,
  answers,
  onAnswers,
  units,
}: {
  care: BodyCare;
  pace: GoalPace | null;
  parts: AssessmentPart[];
  answers: ReadinessAnswers;
  onAnswers: (next: ReadinessAnswers) => void;
  units: { weight: (kg: number) => string };
}) {
  const flagged = answers.chestPain || answers.dizzy || answers.supervised;
  const body = care.notes.length ? care.notes : ['Nothing in your answers needs special care. We’ll build up step by step.'];
  return (
    <View style={styles.wrap}>
      <Card eyebrow="How I’ll train you">
        {body.map((line) => (
          <Line key={line} text={line} />
        ))}
      </Card>

      {pace ? (
        <Card eyebrow="Your goal">
          <Line
            text={
              pace.realistic
                ? `Your timeline works: about ${units.weight(pace.neededKgPerWeek ?? pace.safeKgPerWeek)} a week is a pace your body can hold.`
                : `Your timeline asks for ${units.weight(pace.neededKgPerWeek!)} a week. I plan for at most ${units.weight(pace.safeKgPerWeek)}, so think of it as about ${pace.safeWeeks} weeks. Slower lasts longer.`
            }
          />
        </Card>
      ) : null}

      <Card eyebrow="Three quick health questions">
        <ReadinessQuestions answers={answers} onChange={onAnswers} />
        {flagged ? (
          <Text style={styles.flag}>Thanks for telling me. I’ll keep your sessions steady and skip hard efforts. Please check with your doctor before pushing hard.</Text>
        ) : null}
      </Card>

      <Card eyebrow="What I set up for you">
        {parts.map((part) => (
          <View key={part.label} style={styles.part}>
            <Text style={styles.partLabel}>{part.label}</Text>
            <Text style={styles.partWhy}>{part.why}</Text>
          </View>
        ))}
      </Card>

      <Card eyebrow="Got recent blood tests?">
        <Line text="Send them any time: tap + in the chat, then Send a report. I’ll explain the numbers and fit your plan around them." />
      </Card>
    </View>
  );
}

function Card({ eyebrow, children }: { eyebrow: string; children: React.ReactNode }) {
  return (
    <View style={styles.card}>
      <Text style={styles.eyebrow}>{eyebrow}</Text>
      {children}
    </View>
  );
}

function Line({ text }: { text: string }) {
  return <Text style={styles.line}>{text}</Text>;
}

const styles = StyleSheet.create({
  wrap: { gap: 12, width: '100%' },
  card: { borderRadius: 24, padding: 16, gap: 10, backgroundColor: act.card, borderWidth: StyleSheet.hairlineWidth, borderColor: act.hairline },
  eyebrow: { color: act.lime, fontSize: 12, fontWeight: '900', letterSpacing: 1.1, textTransform: 'uppercase' },
  line: { color: act.ink, fontSize: 15, fontWeight: '600', lineHeight: 21 },
  flag: { color: act.soft, fontSize: 14, fontWeight: '600', lineHeight: 20 },
  part: { gap: 2 },
  partLabel: { color: act.ink, fontSize: 15.5, fontWeight: '800' },
  partWhy: { color: act.soft, fontSize: 14, fontWeight: '600', lineHeight: 20 },
});

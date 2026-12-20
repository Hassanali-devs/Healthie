import type { Goal, PlanVersion } from '@flex/fitness-engine';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { formatDayMonth } from '@/src/data/dates';
import { act, Caps } from '@/src/ui/activity/primitives';
import { Button } from '@/src/ui/kit';
import { PressScale } from '@/src/ui/motion';

const GOAL: Record<Goal, string> = {
  strength: 'Get stronger',
  fitness: 'Get fitter',
  composition: 'Lose fat and get in shape',
  consistency: 'Build a steady habit',
};

const LINKS = [
  { label: 'Meal plan', href: '/nutrition/meal-plan' },
  { label: 'Change plan', href: '/(onboarding)/training' },
  { label: 'Ask coach', href: '/(tabs)/coach' },
] as const;

/** The plan the coach made at signup: the goal, how much training and how many meals. */
export function CoachPlan({ plan, goal, meals, kcal }: { plan: PlanVersion | undefined; goal: Goal | null; meals: number | null; kcal: number | null }) {
  if (!plan) {
    return (
      <View style={styles.card}>
        <Caps color={act.lime}>Your coach’s plan</Caps>
        <Text style={styles.goal}>No plan yet</Text>
        <Text style={[styles.made, { marginBottom: 14 }]}>Your coach will plan your workouts and rest days for the week.</Text>
        <Button label="Make my plan" onPress={() => router.push('/(onboarding)/plan')} />
      </View>
    );
  }
  const training = plan.days.filter((day) => day.kind === 'training');
  const facts = [
    { value: String(training.length), label: 'days a week' },
    training[0] && { value: String(training[0].minutes), label: 'min each' },
    meals && { value: String(meals), label: 'meals a day' },
    kcal && { value: kcal.toLocaleString('en-US'), label: 'kcal a day' },
  ].filter((fact) => !!fact);
  return (
    <View style={styles.card}>
      <Caps color={act.lime}>Your coach’s plan</Caps>
      <Text accessibilityRole="header" style={styles.goal}>
        {goal ? GOAL[goal] : 'Your weekly plan'}
      </Text>
      <Text style={styles.made}>Made for you on {formatDayMonth(plan.acceptedOn)}</Text>
      <View style={styles.facts}>
        {facts.map((fact) => (
          <View key={fact.label} accessible accessibilityLabel={`${fact.value} ${fact.label}`} style={styles.fact}>
            <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
              {fact.value}
            </Text>
            <Text style={styles.label}>{fact.label}</Text>
          </View>
        ))}
      </View>
      <View style={styles.links}>
        {LINKS.map(({ label, href }) => (
          <PressScale key={label} accessibilityRole="button" onPress={() => router.push(href)} style={styles.link}>
            <Text style={styles.linkText} numberOfLines={1}>
              {label}
            </Text>
          </PressScale>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    padding: 18,
    marginBottom: 22,
    backgroundColor: '#0E1314',
    borderWidth: 1,
    borderColor: 'rgba(199,255,50,0.28)',
  },
  goal: { color: act.ink, fontSize: 25, lineHeight: 30, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.9, marginTop: 8 },
  made: { color: act.muted, fontSize: 13, lineHeight: 19, fontWeight: '600', marginTop: 4 },
  facts: { flexDirection: 'row', gap: 10, marginTop: 16, marginBottom: 16 },
  fact: { flex: 1, minWidth: 0 },
  value: { color: act.ink, fontSize: 22, fontWeight: '900', letterSpacing: -0.6, fontVariant: ['tabular-nums'] },
  label: { color: act.muted, fontSize: 11.5, lineHeight: 15, fontWeight: '700', marginTop: 2 },
  links: { flexDirection: 'row', gap: 8 },
  link: {
    flexGrow: 1,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  linkText: { color: act.ink, fontSize: 13.5, fontWeight: '800' },
});

import { StyleSheet, Text, View } from 'react-native';
import { PressScale } from '@/src/ui/motion';
import { LIME } from './FlexVisionHeader';

type Props = {
  name: string;
  portion: string;
  calories: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  estimated: boolean;
  onEdit: () => void;
  coachInsight?: string;
  onCoach?: () => void;
};

function fmt(n: number | null): string {
  if (n === null || !Number.isFinite(n)) return '—';
  return String(Math.round(n));
}

/** Nutrition + coach cards for food review. Place under the photo, not nested in another card. */
export function FlexSnapFoodReviewCard({
  name,
  portion,
  calories,
  protein,
  carbs,
  fat,
  estimated,
  onEdit,
  coachInsight,
  onCoach,
}: Props) {
  return (
    <View style={styles.group}>
      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.title}>{name}</Text>
          <PressScale accessibilityRole="button" accessibilityLabel="Edit meal items" onPress={onEdit} style={styles.edit}>
            <Text style={styles.editText}>Edit</Text>
          </PressScale>
        </View>
        <Text style={styles.muted}>
          {estimated ? 'Estimated portion · ' : ''}
          {portion}
        </Text>
        <View style={styles.divider} />
        <Text style={styles.kcal}>
          {fmt(calories)} <Text style={styles.muted}>kcal</Text>
        </Text>
        {estimated ? <Text style={styles.estimate}>ESTIMATED</Text> : null}
        <View style={styles.macros}>
          {(
            [
              ['P', protein, 'Protein'],
              ['C', carbs, 'Carbs'],
              ['F', fat, 'Fat'],
            ] as const
          ).map(([letter, value, label], index) => (
            <View key={label} style={[styles.macroCol, index > 0 && styles.macroBorder]}>
              <Text style={styles.metric}>
                <Text style={{ color: LIME }}>{letter}</Text> {fmt(value)} g
              </Text>
              <Text style={styles.muted}>{label}</Text>
            </View>
          ))}
        </View>
      </View>

      {coachInsight ? (
        <PressScale
          accessibilityRole={onCoach ? 'button' : undefined}
          disabled={!onCoach}
          onPress={onCoach ?? (() => undefined)}
          style={styles.card}
        >
          <Text style={styles.coachLabel}>COACH</Text>
          <View style={styles.coachRow}>
            <Text style={styles.insight}>{coachInsight}</Text>
            {onCoach ? <Text style={styles.arrow}>→</Text> : null}
          </View>
        </PressScale>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 12 },
  card: {
    backgroundColor: '#1A1A1A',
    borderRadius: 24,
    padding: 18,
    gap: 8,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { flex: 1, fontSize: 22, fontWeight: '800', color: '#fff' },
  edit: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    backgroundColor: '#303030',
    justifyContent: 'center',
  },
  editText: { fontWeight: '700', color: '#fff' },
  muted: { color: '#A3A3A3', fontSize: 14 },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#303030',
    marginVertical: 5,
  },
  kcal: { fontSize: 38, fontWeight: '800', color: '#fff' },
  estimate: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    color: LIME,
  },
  macros: { flexDirection: 'row', paddingTop: 8 },
  macroCol: { flex: 1 },
  macroBorder: {
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: '#303030',
    paddingLeft: 12,
  },
  metric: { color: '#fff', fontSize: 16, fontWeight: '700' },
  coachLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    color: '#A3A3A3',
  },
  coachRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  insight: { flex: 1, fontSize: 15, lineHeight: 22, color: '#fff' },
  arrow: { color: '#fff', fontSize: 16, fontWeight: '700' },
});

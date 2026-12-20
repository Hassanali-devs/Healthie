import { StyleSheet, Text, View } from 'react-native';
import { PressScale } from '@/src/ui/motion';
import { LIME } from './FlexVisionHeader';

export type PortionFit = 'smaller' | 'typical' | 'larger';

type SugarSaltNote = {
  nutrient: 'sugar' | 'salt';
  tone: 'warn' | 'good';
  message: string;
};

type Props = {
  name: string;
  portion: string;
  calories: number | null;
  calorieRange?: { low: number; high: number } | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  sugar: number | null;
  salt: number | null;
  sugarSaltNotes?: SugarSaltNote[];
  estimated: boolean;
  portionFit: PortionFit;
  onPortionFit: (fit: PortionFit) => void;
  onEdit: () => void;
  coachInsight?: string;
  onCoach?: () => void;
};

function fmt(n: number | null): string {
  if (n === null || !Number.isFinite(n)) return '—';
  return String(Math.round(n));
}

function fmt1(n: number | null): string {
  if (n === null || !Number.isFinite(n)) return '—';
  const rounded = Math.round(n * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

/** Nutrition + coach cards for food review. Place under the photo, not nested in another card. */
export function FlexSnapFoodReviewCard({
  name,
  portion,
  calories,
  calorieRange,
  protein,
  carbs,
  fat,
  sugar,
  salt,
  sugarSaltNotes = [],
  estimated,
  portionFit,
  onPortionFit,
  onEdit,
  coachInsight,
  onCoach,
}: Props) {
  const rangeLabel =
    calorieRange && calorieRange.high > calorieRange.low
      ? `${fmt(calorieRange.low)}–${fmt(calorieRange.high)} kcal`
      : null;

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

        <View style={styles.fitRow}>
          {(
            [
              ['smaller', 'Smaller'],
              ['typical', 'Looks right'],
              ['larger', 'Larger'],
            ] as const
          ).map(([key, label]) => {
            const on = portionFit === key;
            return (
              <PressScale
                key={key}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`Portion ${label}`}
                sense="select"
                onPress={() => onPortionFit(key)}
                style={[styles.fitChip, on && styles.fitChipOn]}
              >
                <Text style={[styles.fitText, on && styles.fitTextOn]}>{label}</Text>
              </PressScale>
            );
          })}
        </View>

        <View style={styles.divider} />
        <Text style={styles.kcal}>
          {fmt(calories)} <Text style={styles.muted}>kcal</Text>
        </Text>
        {rangeLabel ? <Text style={styles.range}>{rangeLabel} likely range</Text> : null}
        {estimated ? <Text style={styles.estimate}>ESTIMATED · adjust if angle fooled the size</Text> : null}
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
        <View style={styles.macros}>
          {(
            [
              ['S', sugar, 'Sugar'],
              ['Sa', salt, 'Salt'],
            ] as const
          ).map(([letter, value, label], index) => (
            <View key={label} style={[styles.macroCol, index > 0 && styles.macroBorder]}>
              <Text style={styles.metric}>
                <Text style={{ color: LIME }}>{letter}</Text> {fmt1(value)} g
              </Text>
              <Text style={styles.muted}>{label}</Text>
            </View>
          ))}
        </View>
        {sugarSaltNotes.length ? (
          <View style={styles.notes}>
            {sugarSaltNotes.map((note) => (
              <Text
                key={`${note.nutrient}-${note.tone}`}
                style={[styles.note, note.tone === 'warn' ? styles.noteWarn : styles.noteGood]}
              >
                {note.message}
              </Text>
            ))}
          </View>
        ) : null}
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
  title: { flex: 1, fontSize: 22, fontWeight: '900', fontStyle: 'italic', color: '#fff' },
  edit: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    backgroundColor: '#303030',
    justifyContent: 'center',
  },
  editText: { fontWeight: '700', color: '#fff' },
  muted: { color: '#A3A3A3', fontSize: 14 },
  fitRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  fitChip: {
    flex: 1,
    minHeight: 40,
    borderRadius: 14,
    backgroundColor: '#242424',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  fitChipOn: {
    backgroundColor: '#1F2A0A',
    borderWidth: 1.5,
    borderColor: LIME,
  },
  fitText: { color: '#A3A3A3', fontWeight: '700', fontSize: 12 },
  fitTextOn: { color: '#fff' },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#303030',
    marginVertical: 5,
  },
  kcal: { fontSize: 38, fontWeight: '900', fontStyle: 'italic', color: '#fff' },
  range: { color: '#A3A3A3', fontSize: 13, fontWeight: '600' },
  estimate: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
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
  notes: { gap: 6, paddingTop: 4 },
  note: { fontSize: 13, lineHeight: 18, fontWeight: '600' },
  noteWarn: { color: '#FFB4A8' },
  noteGood: { color: LIME },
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

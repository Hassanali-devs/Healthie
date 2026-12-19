import { sumNutrients } from '@flex/fitness-engine';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { deleteMeal, listMeals, type MealItem } from '@/src/data/db';
import { todayISO } from '@/src/data/dates';
import { useApp } from '@/src/state/app';
import { formatFoodMass, unitsOf } from '@/src/units/prefs';
import { Stage, StageCTA, leaveStage } from '@/src/ui/cinematic';
import { LivingPhoto } from '@/src/ui/media';
import { PressScale, StaggerItem } from '@/src/ui/motion';
import { mealPhoto } from '@/src/ui/photos';
import { useTheme } from '@/src/ui/theme';

export default function Diary() {
  const theme = useTheme();
  const { db, account, profile } = useApp();
  const massUnit = unitsOf(profile).massUnit;
  const [meals, setMeals] = useState<MealItem[]>([]);
  const load = useCallback(() => {
    if (!db || !account) return;
    const today = todayISO();
    listMeals(db, account.id, today, today).then(setMeals);
  }, [db, account]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const totals = sumNutrients(meals.map((meal) => ({ kcal: meal.kcal, proteinG: meal.proteinG, carbsG: meal.carbsG, fatG: meal.fatG })));

  return (
    <Stage
      photo="meal_bowl"
      chapters={[
        { id: 'capture', label: 'Capture' },
        { id: 'confirm', label: 'Confirm' },
      ]}
      active={1}
      copy={{
        key: `diary-${meals.length}-${totals.kcal}`,
        eyebrow: 'Diary',
        title: meals.length ? `*${totals.kcal}* kcal today` : 'Diary is *empty*',
        subtitle: meals.length
          ? `${meals.length} entr${meals.length === 1 ? 'y' : 'ies'} · P ${Math.round(totals.proteinG)} · C ${Math.round(totals.carbsG)} · F ${Math.round(totals.fatG)}`
          : 'Confirmed meals for today live here.',
      }}
      onBack={leaveStage}
      footer={<StageCTA id="add" label="Add food" onPress={() => router.push('/nutrition/search')} />}
    >
      {meals.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.empty}>Snap a plate or search a food to fill today.</Text>
        </View>
      ) : null}

      {meals.map((meal, index) => (
        <StaggerItem key={meal.id} index={index}>
          <View style={styles.row}>
            <LivingPhoto source={mealPhoto(meal.foodName)} style={styles.still} intensity={0.25} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.name} numberOfLines={1}>
                {meal.foodName}
              </Text>
              <Text style={styles.meta}>
                {meal.mealType} · {formatFoodMass(meal.grams, massUnit)} · {meal.kcal} kcal
              </Text>
            </View>
            <PressScale
              accessibilityRole="button"
              accessibilityLabel={`Remove ${meal.foodName}`}
              onPress={() =>
                Alert.alert('Remove this entry?', meal.foodName, [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Remove',
                    style: 'destructive',
                    onPress: async () => {
                      if (!db || !account) return;
                      await deleteMeal(db, account.id, meal.id);
                      load();
                    },
                  },
                ])
              }
              hitSlop={8}
              style={[styles.remove, { borderColor: 'rgba(255,184,77,0.35)' }]}
            >
              <Text style={{ color: theme.warning, fontWeight: '700', fontSize: 12 }}>Remove</Text>
            </PressScale>
          </View>
        </StaggerItem>
      ))}
    </Stage>
  );
}

const styles = StyleSheet.create({
  emptyBox: {
    marginTop: 4,
    padding: 18,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.05)',
    marginBottom: 8,
  },
  empty: { color: 'rgba(255,255,255,0.58)', lineHeight: 21, fontSize: 14.5 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 84,
    borderRadius: 24,
    padding: 12,
    marginBottom: 10,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  still: { width: 56, height: 56, borderRadius: 16, overflow: 'hidden' },
  name: { color: '#FFFFFF', fontWeight: '800', fontSize: 16, letterSpacing: -0.2 },
  meta: { color: 'rgba(255,255,255,0.55)', marginTop: 4, fontSize: 13, fontVariant: ['tabular-nums'] },
  remove: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
});

import { FOODS, nutrientsForGrams, sumNutrients } from '@formiq/fitness-engine';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addMeal, getFood } from '@/src/data/db';
import { todayISO } from '@/src/data/dates';
import { estimateMealFromPhoto } from '@/src/data/mealVisionClient';
import { sense } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { PressScale } from '@/src/ui/motion';
import { photos } from '@/src/ui/photos';
import { useResponsive } from '@/src/ui/responsive';
import { useTheme } from '@/src/ui/theme';

type DraftItem = {
  key: string;
  foodId: string;
  name: string;
  grams: number;
  selected: boolean;
  confidence?: string;
};

export default function ScanReview() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { gutter } = useResponsive();
  const params = useLocalSearchParams<{ uri?: string; source?: string }>();
  const { db, account, profile, refresh } = useApp();
  const [items, setItems] = useState<DraftItem[]>([]);
  const [notice, setNotice] = useState('Reading the plate…');
  const [provider, setProvider] = useState('…');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const source = (params.source === 'sample' || params.source === 'library' || params.source === 'camera'
    ? params.source
    : 'camera') as 'sample' | 'camera' | 'library';

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      const result = await estimateMealFromPhoto({ uri: params.uri, source });
      if (!alive) return;
      setProvider(result.provider);
      setNotice(result.notice);
      setItems(
        result.items.map((item, index) => ({
          key: `${item.foodId}-${index}`,
          foodId: item.foodId,
          name: item.name,
          grams: item.grams,
          selected: true,
          confidence: item.confidence,
        })),
      );
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [params.uri, source]);

  const totals = useMemo(() => {
    const nutrients = items
      .filter((item) => item.selected)
      .map((item) => {
        const food = FOODS.find((row) => row.id === item.foodId);
        return food ? nutrientsForGrams(food.per100g, item.grams) : { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 };
      });
    return sumNutrients(nutrients);
  }, [items]);

  const diabetesAware = (profile?.conditionIds ?? []).some((id) => id === 'type2_diabetes' || id === 'prediabetes');
  const uri = params.uri && params.uri !== 'sample' ? params.uri : null;
  const hasDraft = items.some((item) => item.selected);
  const visionOk = provider === 'openai' || provider === 'anthropic';
  const emptyDraft = !loading && items.length === 0;

  function toggle(key: string) {
    setItems((current) => current.map((item) => (item.key === key ? { ...item, selected: !item.selected } : item)));
  }

  async function confirm() {
    if (!db || !account || saving) return;
    const chosen = items.filter((item) => item.selected);
    if (!chosen.length) return;
    setSaving(true);
    try {
      for (const item of chosen) {
        const food = await getFood(db, item.foodId);
        if (!food) continue;
        const nutrients = nutrientsForGrams(food.per100g, item.grams);
        await addMeal(db, account.id, {
          localDate: todayISO(),
          mealType: 'snap',
          food,
          grams: item.grams,
          nutrients,
        });
      }
      await refresh();
      void sense.play('success');
      router.replace('/(tabs)/fuel');
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={[styles.fill, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={{ paddingBottom: 140 + insets.bottom }} showsVerticalScrollIndicator={false}>
        <View style={{ height: 280 }}>
          {uri ? (
            <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors />
          ) : (
            <Image source={photos.meal_bowl} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors />
          )}
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.4)' }]} />
          <View style={[styles.heroCopy, { paddingTop: insets.top + 12, paddingHorizontal: gutter }]}>
            <PressScale accessibilityRole="button" onPress={() => router.back()} style={styles.back}>
              <Text style={{ color: '#fff', fontSize: 18, fontWeight: '700' }}>‹</Text>
            </PressScale>
            <Text style={styles.heroEyebrow}>
              {loading ? 'REVIEW · ANALYZING' : visionOk ? 'REVIEW · VISION' : emptyDraft ? 'REVIEW · NEEDS FOODS' : 'REVIEW · DRAFT'}
            </Text>
            <Text style={styles.heroTitle}>{emptyDraft ? 'Add foods to continue' : 'Does this look right?'}</Text>
            <Text style={styles.heroSub}>{notice}</Text>
          </View>
        </View>

        <View style={{ paddingHorizontal: gutter, marginTop: -28 }}>
          {loading ? (
            <View style={[styles.card, { backgroundColor: theme.card, alignItems: 'center', paddingVertical: 36 }]}>
              <ActivityIndicator color={theme.primary} />
              <Text style={{ color: theme.muted, marginTop: 12 }}>Estimating from the plate…</Text>
            </View>
          ) : emptyDraft ? (
            <Animated.View entering={FadeInDown.springify()} style={[styles.card, { backgroundColor: theme.card }]}>
              <Text style={{ color: theme.muted, fontSize: 12, fontWeight: '700', letterSpacing: 1 }}>NO AUTO MATCH</Text>
              <Text style={{ color: theme.ink, fontSize: 22, fontWeight: '800', letterSpacing: -0.6, marginTop: 8 }}>
                Your photo is saved for review — we did not invent ingredients.
              </Text>
              <Text style={{ color: theme.muted, marginTop: 10, lineHeight: 20, fontSize: 14 }}>
                Search chicken, rice, or whatever is on the plate, set grams, then confirm. That keeps the diary honest.
              </Text>
            </Animated.View>
          ) : (
            <Animated.View entering={FadeInDown.springify()} style={[styles.card, { backgroundColor: theme.card }]}>
              <Text style={{ color: theme.muted, fontSize: 12, fontWeight: '700', letterSpacing: 1 }}>DRAFT TOTAL</Text>
              <Text style={{ color: theme.ink, fontSize: 40, fontWeight: '800', letterSpacing: -1.4, marginTop: 4 }}>
                {Math.round(totals.kcal)}
                <Text style={{ fontSize: 18, color: theme.muted }}> kcal</Text>
              </Text>
              <Text style={{ color: theme.muted, marginTop: 6 }}>
                P {Math.round(totals.proteinG)}g · C {Math.round(totals.carbsG)}g · F {Math.round(totals.fatG)}g
              </Text>
              {diabetesAware ? (
                <Text style={{ color: theme.primary, marginTop: 10, fontSize: 13, fontWeight: '600' }}>
                  Confirm carbs carefully — guidance only, not a glucose reading.
                </Text>
              ) : null}
            </Animated.View>
          )}

          {!loading && !emptyDraft ? (
            <>
              <Text style={{ color: theme.muted, marginTop: 18, marginBottom: 8, fontWeight: '700' }}>Detected items</Text>
              {items.map((item, index) => {
                const food = FOODS.find((row) => row.id === item.foodId);
                const n = food ? nutrientsForGrams(food.per100g, item.grams) : null;
                return (
                  <Animated.View key={item.key} entering={FadeInDown.delay(60 * index).springify()}>
                    <PressScale
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: item.selected }}
                      sense="select"
                      onPress={() => toggle(item.key)}
                      style={[
                        styles.row,
                        {
                          backgroundColor: item.selected ? theme.primarySoft : theme.card,
                          borderColor: item.selected ? theme.primary : 'transparent',
                        },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: theme.ink, fontWeight: '700', fontSize: 16 }}>{item.name}</Text>
                        <Text style={{ color: theme.muted, marginTop: 2 }}>
                          ~{item.grams} g · {n ? `${Math.round(n.kcal)} kcal` : '—'}
                          {item.confidence ? ` · ${item.confidence}` : ''}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.tick,
                          {
                            backgroundColor: item.selected ? theme.primary : 'transparent',
                            borderColor: item.selected ? theme.primary : '#555',
                          },
                        ]}
                      />
                    </PressScale>
                  </Animated.View>
                );
              })}
            </>
          ) : null}

          {!loading && emptyDraft ? (
            <View style={{ marginTop: 18, gap: 10 }}>
              {['Chicken breast, cooked', 'Cooked white rice', 'Plain yogurt'].map((hint) => (
                <View key={hint} style={[styles.hint, { backgroundColor: theme.card }]}>
                  <Text style={{ color: theme.muted, fontSize: 13 }}>Try searching</Text>
                  <Text style={{ color: theme.ink, fontWeight: '700', marginTop: 2 }}>{hint}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16), paddingHorizontal: gutter, backgroundColor: theme.background }]}>
        {emptyDraft ? (
          <>
            <PressScale
              accessibilityRole="button"
              onPress={() => router.push('/nutrition/search')}
              style={[styles.cta, { backgroundColor: theme.primary }]}
            >
              <Text style={{ color: theme.onPrimary, fontWeight: '800', fontSize: 16 }}>Search foods</Text>
            </PressScale>
            <PressScale accessibilityRole="button" onPress={() => router.back()}>
              <Text style={{ color: theme.muted, textAlign: 'center', marginTop: 12, fontWeight: '600' }}>Retake photo</Text>
            </PressScale>
          </>
        ) : (
          <>
            <PressScale
              accessibilityRole="button"
              disabled={saving || loading || !hasDraft}
              sense="commit"
              onPress={confirm}
              style={[
                styles.cta,
                {
                  backgroundColor: theme.primary,
                  opacity: saving || loading || !hasDraft ? 0.4 : 1,
                },
              ]}
            >
              <Text style={{ color: theme.onPrimary, fontWeight: '800', fontSize: 16 }}>
                {saving ? 'Saving…' : 'Confirm & log meal'}
              </Text>
            </PressScale>
            <PressScale accessibilityRole="button" onPress={() => router.push('/nutrition/search')}>
              <Text style={{ color: theme.muted, textAlign: 'center', marginTop: 12, fontWeight: '600' }}>
                Edit with food search
              </Text>
            </PressScale>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  heroCopy: { flex: 1, justifyContent: 'flex-end', paddingBottom: 36 },
  back: {
    position: 'absolute',
    top: 0,
    left: 20,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroEyebrow: { color: '#C8FF32', fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  heroTitle: { color: '#FFFFFF', fontSize: 30, fontWeight: '800', letterSpacing: -0.8, marginTop: 6 },
  heroSub: { color: 'rgba(255,255,255,0.72)', marginTop: 6, fontSize: 13, lineHeight: 18, maxWidth: 340 },
  card: { borderRadius: 28, padding: 18 },
  row: {
    borderRadius: 22,
    borderWidth: 1.5,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  tick: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5 },
  hint: { borderRadius: 18, padding: 14 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 12 },
  cta: { minHeight: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
});

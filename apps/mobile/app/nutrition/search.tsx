import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import type { FoodRow } from '@/src/data/db';
import { searchFoodsMerged } from '@/src/data/foodSearchClient';
import { useApp } from '@/src/state/app';
import { useLogDate } from '@/src/state/useLogDate';
import { formatFoodMass, unitsOf } from '@/src/units/prefs';
import { Stage, StageCTA, StageLink, leaveStage } from '@/src/ui/cinematic';
import { FoodThumb } from '@/src/ui/food/FoodThumb';
import { foodSourceLabel } from '@/src/ui/food/foodText';
import { PressScale, StaggerItem } from '@/src/ui/motion';
import { useTheme } from '@/src/ui/theme';

export default function FoodSearch() {
  const theme = useTheme();
  const { db, account, profile } = useApp();
  const massUnit = unitsOf(profile).massUnit;
  const { past, dated } = useLogDate();
  const params = past ? { date: past } : {};
  const [query, setQuery] = useState('');
  const [foods, setFoods] = useState<FoodRow[]>([]);
  const [notice, setNotice] = useState('');
  const load = useCallback(() => {
    if (!db || !account) return;
    searchFoodsMerged(db, account.id, query).then((result) => {
      setFoods(result.foods);
      setNotice(result.notice);
    });
  }, [db, account, query]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <Stage
      quiet
      photo="protein_meal"
      chapters={[
        { id: 'capture', label: 'Capture' },
        { id: 'confirm', label: 'Confirm' },
      ]}
      active={0}
      copy={{
        key: `search-${query.trim() || 'idle'}`,
        eyebrow: dated('Add food'),
        title: query.trim() ? `Results for *${query.trim()}*` : 'Find a *food*',
      }}
      onBack={leaveStage}
      footer={
        <>
          {/* Snap saves to today. */}
          {past ? null : <StageCTA id="snap" label="Open Snap instead" tone="skip" onPress={() => router.push('/snap')} />}
          <StageLink label="Create a custom food" onPress={() => router.push({ pathname: '/nutrition/custom-food', params })} />
        </>
      }
    >
      <TextInput
        accessibilityLabel="Search foods"
        value={query}
        onChangeText={setQuery}
        placeholder="Chicken, oats, yogurt…"
        placeholderTextColor="rgba(255,255,255,0.55)"
        selectionColor={theme.primary}
        cursorColor={theme.primary}
        autoFocus
        style={styles.search}
      />
      {notice && query.trim() ? <Text style={styles.notice}>{notice}</Text> : null}
      {foods.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.empty}>
            {query.trim() ? 'No match. Try another name or create a custom food.' : 'Start typing to search.'}
          </Text>
        </View>
      ) : (
        foods.map((food, index) => (
          <StaggerItem key={food.id} index={index}>
            <PressScale
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/nutrition/food/[id]', params: { id: food.id, ...params } })}
              style={styles.row}
            >
              <FoodThumb name={food.name} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.name} numberOfLines={1}>
                  {food.name}
                </Text>
                <Text style={styles.meta}>
                  {food.per100g.kcal} kcal / {formatFoodMass(100, massUnit)} · {foodSourceLabel(food.source)}
                </Text>
              </View>
              <View style={[styles.chevron, { backgroundColor: theme.primarySoft }]}>
                <Text style={{ color: theme.primary, fontWeight: '800', fontSize: 16 }}>›</Text>
              </View>
            </PressScale>
          </StaggerItem>
        ))
      )}
    </Stage>
  );
}

const styles = StyleSheet.create({
  search: {
    minHeight: 56,
    borderRadius: 20,
    backgroundColor: 'rgba(16,18,18,0.92)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.28)',
    color: '#FFFFFF',
    paddingHorizontal: 18,
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 12,
  },
  emptyBox: {
    marginTop: 8,
    padding: 18,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  empty: { color: 'rgba(255,255,255,0.58)', lineHeight: 21, fontSize: 14.5 },
  notice: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 12.5,
    lineHeight: 18,
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 80,
    borderRadius: 24,
    padding: 12,
    marginBottom: 10,
    backgroundColor: 'rgba(22,24,24,0.9)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  name: { color: '#FFFFFF', fontWeight: '800', fontSize: 16, letterSpacing: -0.2 },
  meta: { color: 'rgba(255,255,255,0.55)', marginTop: 4, fontSize: 13, fontVariant: ['tabular-nums'] },
  chevron: {
    width: 32,
    height: 32,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

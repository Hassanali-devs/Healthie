import { consolidateGroceries, groceryEntriesFromDietPlan, recipesAllowed, RECIPES } from '@flex/fitness-engine';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { getCurrentDietPlan, groceryChecks, setGroceryCheck } from '@/src/data/db';
import { cine, Fade } from '@/src/run/components/Cinematic';
import { RunHeroPage } from '@/src/run/components/RunHeroPage';
import { useApp } from '@/src/state/app';
import { foodPhotoKey } from '@/src/ui/food/foodPhoto';
import { marketStill } from '@/src/ui/food/mealStills';
import { Icon } from '@/src/ui/kit';
import { PressScale, ProgressFill } from '@/src/ui/motion';
import { photos } from '@/src/ui/photos';
import { useResponsive } from '@/src/ui/responsive';
import { formatFoodMass, unitsOf } from '@/src/units/prefs';

const BASE = '#06090A';
const GAP = 12;

export default function Groceries() {
  const { db, account, profile } = useApp();
  const { contentMax, gutter, isPhone, width } = useResponsive();
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  /** Null until the list has loaded. */
  const [list, setList] = useState<{ fromPlan: boolean; items: { foodId: string; name: string; grams: number }[] } | null>(null);

  const load = useCallback(async () => {
    if (!db || !account) return;
    const [checkRows, diet] = await Promise.all([
      groceryChecks(db, account.id),
      getCurrentDietPlan(db, account.id),
    ]);
    setChecks(checkRows);
    if (diet) {
      setList({ fromPlan: true, items: consolidateGroceries(groceryEntriesFromDietPlan(diet.plan)) });
      return;
    }
    const recipes = recipesAllowed(profile?.allergens ?? [], RECIPES);
    setList({ fromPlan: false, items: consolidateGroceries(recipes.map((recipe) => ({ recipe, servings: 1 }))) });
  }, [db, account, profile?.allergens]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const items = list?.items ?? [];
  const done = items.filter((item) => checks[item.foodId]).length;
  const columns = isPhone ? 2 : 3;
  const tile = Math.floor((Math.min(width, contentMax) - gutter * 2 - GAP * (columns - 1)) / columns);
  const massUnit = unitsOf(profile).massUnit;

  return (
    <RunHeroPage
      id="groceries"
      photo={marketStill.source}
      aspect={marketStill.aspect}
      focusY={marketStill.focusY}
      title="Shopping list"
      subtitle={list && !list.fromPlan ? 'Ideas until you build a diet plan' : 'Everything for this week’s meals'}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/nutrition/meal-plan'))}
    >
      {list && items.length === 0 ? <Text style={styles.empty}>No ingredients left after your allergen filters.</Text> : null}
      {items.length ? (
        <View style={styles.progress}>
          <View style={styles.count}>
            <Text style={styles.countValue}>{done}</Text>
            <Text style={styles.countText}>{done === items.length ? 'All done' : `of ${items.length} in the basket`}</Text>
          </View>
          <View style={styles.track}>
            <ProgressFill ratio={done / items.length} color={cine.lime} height={6} />
          </View>
        </View>
      ) : null}
      <View style={styles.grid}>
        {items.map((item) => (
          <FoodTile
            key={item.foodId}
            id={item.foodId}
            name={item.name}
            mass={formatFoodMass(item.grams, massUnit)}
            size={tile}
            checked={!!checks[item.foodId]}
            onPress={async () => {
              if (!db || !account) return;
              await setGroceryCheck(db, account.id, item.foodId, !checks[item.foodId]);
              void load();
            }}
          />
        ))}
      </View>
    </RunHeroPage>
  );
}

/** One thing to buy, shown as itself. It goes dark once it is in the basket. */
function FoodTile({ id, name, mass, size, checked, onPress }: { id: string; name: string; mass: string; size: number; checked: boolean; onPress: () => void }) {
  const key = foodPhotoKey(name);
  return (
    <PressScale
      accessibilityRole="checkbox"
      accessibilityLabel={`${name}, ${mass}`}
      accessibilityState={{ checked }}
      sense="select"
      onPress={onPress}
      style={[styles.tile, { width: size, height: Math.round(size * 1.12) }]}
    >
      {key ? (
        <Image source={photos[key]} resizeMode="cover" accessibilityIgnoresInvertColors style={{ width: size, height: size, opacity: checked ? 0.28 : 1 }} />
      ) : (
        <View style={styles.noPhoto}>
          <Icon name="fuel" color={cine.faint} size={44} />
        </View>
      )}
      <Fade id={`tile${id.replace(/[^a-zA-Z0-9]/g, '')}`} stops={[[0, BASE, 0.2], [0.3, BASE, 0], [0.5, BASE, 0.1], [0.78, BASE, 0.9], [1, BASE, 1]]} />
      <View style={[styles.check, checked && styles.checkOn]}>
        {checked ? (
          <Svg width={16} height={16} viewBox="0 0 24 24">
            <Path d="M5 12.5l4.5 4.5L19 7.5" stroke="#050708" strokeWidth={3.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </Svg>
        ) : null}
      </View>
      <View style={styles.tileCopy}>
        <Text style={[styles.tileName, checked && styles.tileNameDone]} numberOfLines={2}>{name}</Text>
        <Text style={[styles.tileMass, checked && styles.tileMassDone]}>{mass}</Text>
      </View>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  empty: { color: cine.soft, fontSize: 16, lineHeight: 22, fontWeight: '600' },
  progress: { marginBottom: 20 },
  count: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  countValue: { color: cine.lime, fontSize: 46, lineHeight: 50, fontWeight: '900', fontStyle: 'italic', letterSpacing: -1.4, fontVariant: ['tabular-nums'] },
  countText: { color: cine.soft, fontSize: 16, fontWeight: '700' },
  track: { height: 6, borderRadius: 3, marginTop: 8, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.12)' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  tile: { borderRadius: 24, overflow: 'hidden', backgroundColor: BASE, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.16)' },
  noPhoto: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 30 },
  check: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.7)',
    backgroundColor: 'rgba(6,9,10,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: cine.lime, borderColor: cine.lime },
  tileCopy: { position: 'absolute', left: 14, right: 14, bottom: 12 },
  tileName: { color: cine.ink, fontSize: 16, lineHeight: 19, fontWeight: '800' },
  tileNameDone: { color: cine.muted, textDecorationLine: 'line-through' },
  tileMass: { color: cine.lime, fontSize: 18, fontWeight: '900', fontStyle: 'italic', marginTop: 2, fontVariant: ['tabular-nums'] },
  tileMassDone: { color: cine.muted },
});

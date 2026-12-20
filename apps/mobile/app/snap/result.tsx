import type { SnapResult } from '@flex/contracts';
import { displayMass, kcalRangeForItems, massToGrams, nudgeSnapItemGrams, sanitizeItemNutrition, scaleSnapItemGrams, snapSugarSaltNotes } from '@flex/fitness-engine';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { memoryLinesForCoach } from '@/src/data/coachMemory';
import { getTargets, listMeals } from '@/src/data/db';
import { todayISO } from '@/src/data/dates';
import {
  buildSnapProfile,
  decideLogNow,
  isSnapAutoLogEnabled,
  persistAndMaybeLogSnap,
  snapTotals,
  undoSnapLog,
  logSnapItems,
} from '@/src/data/snapActions';
import { analyzeSnapPhoto, type SnapClientError } from '@/src/data/snapClient';
import { liveActivities } from '@/src/liveActivities';
import { sense } from '@/src/sense';
import { useApp } from '@/src/state/app';
import { formatFoodMass, unitsOf } from '@/src/units/prefs';
import { PressScale } from '@/src/ui/motion';
import { TypedValue } from '@/src/ui/TypedValue';
import {
  FlexSnapAnalysis,
  FlexSnapFoodReviewCard,
  type PortionFit,
  type SnapPhase,
} from '@/src/ui/vision';

type DraftItem = SnapResult['items'][number] & { key: string; selected: boolean; baseGrams: number };

const PORTION_SCALE: Record<PortionFit, number> = {
  smaller: 0.75,
  typical: 1,
  larger: 1.3,
};

export default function SnapResultScreen() {
  const params = useLocalSearchParams<{ uri?: string; source?: string; barcode?: string }>();
  const { db, account, profile, refresh } = useApp();
  const abortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(true);
  const [error, setError] = useState<SnapClientError | null>(null);
  const [result, setResult] = useState<SnapResult | null>(null);
  const [items, setItems] = useState<DraftItem[]>([]);
  const [snapId, setSnapId] = useState<string | null>(null);
  const [logged, setLogged] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [portionFit, setPortionFit] = useState<PortionFit>('typical');

  const source = (
    params.source === 'sample' || params.source === 'library' || params.source === 'barcode'
      ? params.source
      : 'camera'
  ) as 'sample' | 'camera' | 'library' | 'barcode';
  const uriParam = Array.isArray(params.uri) ? params.uri[0] : params.uri;
  const uri = uriParam && uriParam !== 'sample' ? uriParam : null;

  async function runAnalyze() {
    if (!db || !account) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const requestId = ++requestIdRef.current;

    setLoading(true);
    setUploading(true);
    setError(null);
    setResult(null);
    setEditing(false);
    void liveActivities.startSnap({
      phase: 'uploading',
      title: 'Uploading',
      detail: 'Preparing your photo…',
    });

    try {
      const [meals, targets, memoryNotes, autoLog] = await Promise.all([
        listMeals(db, account.id, todayISO(), todayISO()),
        getTargets(db, account.id),
        memoryLinesForCoach(db, account.id),
        isSnapAutoLogEnabled(db, account.id),
      ]);
      if (controller.signal.aborted || requestId !== requestIdRef.current) return;

      setUploading(false);
      void liveActivities.updateSnap({
        phase: 'analyzing',
        title: 'Analyzing',
        detail: 'Reading the plate…',
      });
      const profileCtx = buildSnapProfile(profile, {
        loggedKcalToday: meals.reduce((s, m) => s + m.kcal, 0),
        targetKcal: targets?.kcal ?? null,
        proteinGToday: meals.reduce((s, m) => s + m.proteinG, 0),
        proteinTarget: targets?.proteinG ?? null,
        carbsGToday: meals.reduce((s, m) => s + m.carbsG, 0),
        memoryNotes,
      });

      const barcodeParam = Array.isArray(params.barcode) ? params.barcode[0] : params.barcode;
      const outcome = await analyzeSnapPhoto({
        uri: uriParam,
        source,
        barcode: typeof barcodeParam === 'string' ? barcodeParam : undefined,
        profile: profileCtx,
        signal: controller.signal,
      });

      if (controller.signal.aborted || requestId !== requestIdRef.current) return;

      if (!outcome.ok) {
        if (outcome.error.message === 'Analysis cancelled.') {
          void liveActivities.endSnap(undefined, true);
          return;
        }
        setError(outcome.error);
        setLoading(false);
        void liveActivities.endSnap(
          { phase: 'error', title: 'Couldn’t analyze', detail: outcome.error.message },
          false,
        );
        return;
      }

      const snap = outcome.result;
      setResult(snap);
      setPortionFit('typical');
      setItems(
        snap.items.map((item, index) => ({
          ...item,
          key: `${item.name}-${index}`,
          selected: true,
          baseGrams: item.grams,
        })),
      );

      if (snap.kind === 'not_food') {
        void liveActivities.endSnap(
          { phase: 'not-food', title: 'Not food', detail: 'Try another photo' },
          false,
        );
      } else {
        void liveActivities.endSnap(
          { phase: 'food', title: snap.title || 'Meal ready', detail: 'Tap to review' },
          false,
        );
      }

      const photoUri = uri || 'sample';
      const logNow = decideLogNow(snap, autoLog);
      const persisted = await persistAndMaybeLogSnap({
        db,
        userId: account.id,
        photoUri,
        result: snap,
        logNow,
      });
      if (requestId !== requestIdRef.current) return;

      setSnapId(persisted.snapId);
      setLogged(persisted.logged);
      if (persisted.logged) {
        void sense.play('success');
        await refresh();
      } else {
        void sense.play('select');
      }
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
        setUploading(false);
      }
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      void runAnalyze();
    }, 0);
    return () => {
      clearTimeout(timer);
      abortRef.current?.abort();
      requestIdRef.current += 1;
      void liveActivities.endSnap(undefined, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.uri, params.barcode, source]);

  const selectedItems = useMemo(() => items.filter((item) => item.selected), [items]);
  const totals = useMemo(() => {
    if (!result || !selectedItems.length) {
      return {
        kcal: null as number | null,
        proteinG: null as number | null,
        carbsG: null as number | null,
        fatG: null as number | null,
        sugarG: null as number | null,
        saltG: null as number | null,
      };
    }
    const n = snapTotals({ ...result, items: selectedItems });
    return {
      kcal: n.kcal,
      proteinG: n.proteinG,
      carbsG: n.carbsG,
      fatG: n.fatG,
      sugarG: n.sugarG,
      saltG: n.saltG,
    };
  }, [selectedItems, result]);

  const sugarSaltNotes = useMemo(() => {
    if (totals.sugarG == null || totals.saltG == null) return [];
    return snapSugarSaltNotes(
      { sugarG: totals.sugarG, saltG: totals.saltG },
      profile?.conditionIds ?? [],
    );
  }, [totals.sugarG, totals.saltG, profile?.conditionIds]);

  const liveRange = useMemo(() => {
    if (!result || !selectedItems.length) return null;
    return kcalRangeForItems(selectedItems, result.confidence);
  }, [selectedItems, result]);

  const massUnit = unitsOf(profile).massUnit;
  const portionLabel = useMemo(() => {
    if (!selectedItems.length) return 'No items selected';
    const grams = selectedItems.reduce((sum, item) => sum + item.grams, 0);
    if (selectedItems.length === 1) return `1 serving (≈ ${formatFoodMass(grams, massUnit)})`;
    return `${selectedItems.length} items (≈ ${formatFoodMass(grams, massUnit)})`;
  }, [selectedItems, massUnit]);

  function toggle(key: string) {
    setItems((current) => current.map((item) => (item.key === key ? { ...item, selected: !item.selected } : item)));
  }

  function applyPortionFit(fit: PortionFit) {
    setPortionFit(fit);
    const scale = PORTION_SCALE[fit];
    setItems((current) =>
      current.map((item) => {
        const scaled = scaleSnapItemGrams(
          { name: item.name, grams: item.baseGrams, per100g: item.per100g, confidence: item.confidence, foodId: item.foodId },
          scale,
        );
        return { ...item, ...scaled, key: item.key, selected: item.selected, baseGrams: item.baseGrams };
      }),
    );
    void sense.play('select');
  }

  function setItemMass(key: string, shown: number) {
    setItems((current) =>
      current.map((item) => {
        if (item.key !== key) return item;
        const next = sanitizeItemNutrition(
          { name: item.name, grams: massToGrams(shown, massUnit), per100g: item.per100g, confidence: item.confidence, foodId: item.foodId },
          { userAdjusted: true },
        );
        return {
          ...item,
          ...next,
          key: item.key,
          selected: item.selected,
          baseGrams: next.grams / PORTION_SCALE[portionFit],
        };
      }),
    );
    void sense.play('select');
  }

  function nudgeItem(key: string, delta: number) {
    setItems((current) =>
      current.map((item) => {
        if (item.key !== key) return item;
        const next = nudgeSnapItemGrams(
          { name: item.name, grams: item.grams, per100g: item.per100g, confidence: item.confidence, foodId: item.foodId },
          delta,
        );
        return {
          ...item,
          ...next,
          key: item.key,
          selected: item.selected,
          baseGrams: next.grams / PORTION_SCALE[portionFit],
        };
      }),
    );
    void sense.play('select');
  }

  async function confirmLog() {
    if (logged) {
      router.replace('/(tabs)/fuel');
      return;
    }
    if (!db || !account || !result || !snapId || saving) return;
    setSaving(true);
    try {
      const next: SnapResult = { ...result, items: selectedItems };
      await logSnapItems(db, account.id, snapId, next);
      setLogged(true);
      await refresh();
      void sense.play('success');
    } finally {
      setSaving(false);
    }
  }

  async function undo() {
    if (!db || !account || !snapId || saving) return;
    setSaving(true);
    try {
      await undoSnapLog(db, account.id, snapId);
      setLogged(false);
      await refresh();
      void sense.play('select');
    } finally {
      setSaving(false);
    }
  }

  function cancelAnalysis() {
    abortRef.current?.abort();
    requestIdRef.current += 1;
    void liveActivities.endSnap(undefined, true);
    router.replace('/snap');
  }

  const phase: SnapPhase = loading
    ? uploading
      ? 'uploading'
      : 'analyzing'
    : error
      ? 'error'
      : result?.kind === 'not_food'
        ? 'not-food'
        : result
          ? 'food'
          : 'error';

  const canConfirm =
    logged ||
    (!!selectedItems.length && result?.logEligible !== false && result?.kind !== 'not_food');

  return (
    <FlexSnapAnalysis
      photoUri={uri}
      phase={phase}
      title={result?.title}
      errorMessage={error?.message}
      canConfirm={canConfirm}
      saving={saving}
      confirmLabel={logged ? 'Done' : 'Log meal'}
      secondaryLabel={logged ? 'Undo log' : 'Retake photo'}
      onCancel={cancelAnalysis}
      logged={logged}
      onBack={logged ? () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/fuel')) : undefined}
      onRetake={logged ? () => void undo() : () => router.replace('/snap')}
      onRetry={() => void runAnalyze()}
      onManual={() => router.push('/nutrition/search')}
      onConfirm={() => void confirmLog()}
      result={
        result && phase === 'food' ? (
          <View style={{ gap: 12 }}>
            <FlexSnapFoodReviewCard
              name={result.title}
              portion={portionLabel}
              calories={totals.kcal}
              calorieRange={liveRange}
              protein={totals.proteinG}
              carbs={totals.carbsG}
              fat={totals.fatG}
              sugar={totals.sugarG}
              salt={totals.saltG}
              sugarSaltNotes={sugarSaltNotes}
              estimated={result.confidence !== 'high'}
              portionFit={portionFit}
              onPortionFit={applyPortionFit}
              onEdit={() => setEditing((v) => !v)}
              // The sugar and salt lines already stand right above the coach box.
              coachInsight={sugarSaltNotes.reduce((text, note) => text.replace(note.message, ''), result.coachRemark).replace(/\s+/g, ' ').trim()}
              onCoach={() => router.push('/(tabs)/coach')}
            />

            {editing || result.confidence === 'low' ? (
              <View style={styles.editBlock}>
                <Text style={styles.editLabel}>Detected items</Text>
                {items.map((item) => {
                  const n = snapTotals({ ...result, items: [item] });
                  return (
                    <View key={item.key} style={[styles.itemRow, item.selected && styles.itemSelected]}>
                      <PressScale
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: item.selected }}
                        sense="select"
                        onPress={() => toggle(item.key)}
                        style={styles.itemMain}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={styles.itemName}>{item.name}</Text>
                          <Text style={styles.itemMeta}>
                            ~{formatFoodMass(item.grams, massUnit)} · {Math.round(n.kcal)} kcal · {item.confidence}
                          </Text>
                        </View>
                        <View style={[styles.tick, item.selected && styles.tickOn]} />
                      </PressScale>
                      <View style={styles.stepper}>
                        <PressScale
                          accessibilityRole="button"
                          accessibilityLabel={`Decrease ${item.name} portion`}
                          sense="select"
                          onPress={() => nudgeItem(item.key, -10)}
                          style={styles.stepBtn}
                        >
                          <Text style={styles.stepText}>−</Text>
                        </PressScale>
                        <TypedValue
                          value={displayMass(item.grams, massUnit)}
                          display={String(displayMass(item.grams, massUnit))}
                          unit={massUnit}
                          decimals={massUnit === 'oz' ? 1 : 0}
                          min={massUnit === 'oz' ? 0.2 : 5}
                          max={massUnit === 'oz' ? 70 : 2000}
                          onCommit={(next) => setItemMass(item.key, next)}
                          accessibilityLabel={`${item.name} portion in ${massUnit}`}
                          textStyle={styles.stepMass}
                          unitStyle={styles.stepMassUnit}
                        />
                        <PressScale
                          accessibilityRole="button"
                          accessibilityLabel={`Increase ${item.name} portion`}
                          sense="select"
                          onPress={() => nudgeItem(item.key, 10)}
                          style={styles.stepBtn}
                        >
                          <Text style={styles.stepText}>+</Text>
                        </PressScale>
                      </View>
                    </View>
                  );
                })}
                {result.clarifyingQuestion ? (
                  <Text style={styles.clarify}>{result.clarifyingQuestion}</Text>
                ) : null}
                {logged ? (
                  <Text style={styles.loggedNote}>Logged to today’s diary</Text>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null
      }
    />
  );
}

const styles = StyleSheet.create({
  editBlock: { gap: 8, marginTop: 4 },
  editLabel: {
    color: '#A3A3A3',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  itemRow: {
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: 'transparent',
    backgroundColor: '#242424',
    padding: 10,
    gap: 8,
  },
  itemSelected: {
    borderColor: '#C7FF32',
    backgroundColor: '#1F2A0A',
  },
  itemMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  itemName: { color: '#fff', fontWeight: '700', fontSize: 16 },
  itemMeta: { color: '#A3A3A3', marginTop: 2, fontSize: 13 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4, paddingBottom: 4 },
  stepMass: { color: '#fff', fontSize: 20, fontWeight: '800', minWidth: 52, textAlign: 'center' },
  stepMassUnit: { color: '#A3A3A3', fontSize: 12, fontWeight: '700' },
  stepBtn: {
    width: 56,
    minHeight: 40,
    borderRadius: 12,
    backgroundColor: '#303030',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { color: '#fff', fontSize: 22, fontWeight: '700' },
  tick: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: '#555',
  },
  tickOn: {
    backgroundColor: '#C7FF32',
    borderColor: '#C7FF32',
  },
  clarify: { color: '#C7FF32', fontWeight: '700', marginTop: 8 },
  loggedNote: { color: '#C7FF32', fontWeight: '700', marginTop: 8 },
});

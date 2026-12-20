import { Image, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { cine, Fade, Glow } from '@/src/run/components/Cinematic';
import { mealStill } from '@/src/ui/food/mealStills';
import { PressScale } from '@/src/ui/motion';

const BASE = '#050708';

export type TomorrowPlan = {
  /** "Tue 22" */
  dayLabel: string;
  title: string;
  meta: string;
  rest: boolean;
  /** The first planned meal, when there is a diet plan. */
  meal: { mealType: string; name: string; recipeId: string } | null;
};

/** Tomorrow's session and first meal, so tonight can be spent getting ready. */
export function TomorrowCard({
  plan,
  photo,
  photoIsMeal,
  onPreview,
  onGroceries,
}: {
  plan: TomorrowPlan;
  photo: ImageSourcePropType;
  /** A food still fills the card; an athlete still keeps to the right. */
  photoIsMeal: boolean;
  onPreview: () => void;
  onGroceries: () => void;
}) {
  return (
    <PressScale accessibilityRole="button" accessibilityLabel={`Tomorrow: ${plan.title}. Preview`} onPress={onPreview} style={styles.card}>
      <View style={[styles.photoPane, photoIsMeal && styles.photoPaneFull]} pointerEvents="none">
        <Image source={photo} style={styles.photo} resizeMode="cover" accessibilityIgnoresInvertColors />
      </View>
      <Fade
        id="tomorrowSide"
        direction="horizontal"
        stops={photoIsMeal ? [[0, BASE, 0.95], [0.5, BASE, 0.7], [1, BASE, 0.15]] : [[0, BASE, 1], [0.4, BASE, 0.95], [0.56, BASE, 0.3], [0.7, BASE, 0]]}
      />
      <Glow id="tomorrowGlow" cx={0} cy={1} r={0.8} opacity={0.14} />

      <View style={styles.content}>
        <Text style={styles.kicker}>TOMORROW · {plan.dayLabel.toUpperCase()}</Text>
        <Text style={styles.title} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8}>
          {plan.title}
        </Text>
        {plan.meta ? <Text style={styles.meta}>{plan.meta}</Text> : null}

        {plan.meal ? (
          <View style={styles.meal}>
            <Image source={mealStill(plan.meal.recipeId).source} style={styles.mealThumb} resizeMode="cover" accessibilityIgnoresInvertColors />
            <Text style={styles.mealText} numberOfLines={1}>
              <Text style={styles.mealType}>{plan.meal.mealType} </Text>
              {plan.meal.name}
            </Text>
          </View>
        ) : null}

        <View style={styles.actions}>
          <View style={styles.preview}>
            <Text style={styles.previewText}>{plan.rest ? 'See the week' : 'Preview'}</Text>
          </View>
          {plan.meal ? (
            <PressScale accessibilityRole="button" onPress={onGroceries} style={styles.groceries}>
              <Text style={styles.groceriesText}>Groceries</Text>
            </PressScale>
          ) : null}
        </View>
      </View>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  card: {
    height: 226,
    borderRadius: 26,
    overflow: 'hidden',
    marginBottom: 18,
    backgroundColor: BASE,
    borderWidth: 1,
    borderColor: cine.hairline,
  },
  photoPane: { position: 'absolute', top: 0, right: 0, bottom: 0, width: '52%', maxWidth: 260 },
  photoPaneFull: { width: '100%', maxWidth: undefined },
  photo: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  content: { flex: 1, width: '62%', padding: 16, justifyContent: 'space-between' },
  kicker: { color: cine.lime, fontSize: 10, fontWeight: '800', letterSpacing: 1.3 },
  title: { color: cine.ink, marginTop: 6, fontSize: 25, lineHeight: 28, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.8 },
  meta: { color: cine.soft, fontSize: 13, fontWeight: '700', marginTop: 2 },
  meal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    maxWidth: '100%',
    marginTop: 10,
    paddingRight: 12,
    borderRadius: 999,
    backgroundColor: 'rgba(12,17,18,0.82)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cine.hairline,
  },
  mealThumb: { width: 30, height: 30, borderRadius: 15 },
  mealText: { flexShrink: 1, color: cine.ink, fontSize: 12, fontWeight: '700' },
  mealType: { color: cine.lime, fontWeight: '900' },
  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  preview: { height: 38, paddingHorizontal: 16, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: cine.lime },
  previewText: { color: '#050708', fontSize: 13, fontWeight: '900' },
  groceries: {
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(38,38,38,0.72)',
  },
  groceriesText: { color: cine.lime, fontSize: 13, fontWeight: '800' },
});

import type { ImageSourcePropType } from 'react-native';

export type MealStill = {
  source: ImageSourcePropType;
  /** Photo width / height. */
  aspect: number;
  focusY: number;
};

const baked = (source: ImageSourcePropType): MealStill => ({ source, aspect: 3 / 2, focusY: 0.5 });

/** One photo per recipe, showing the food in it. Made by scripts/bake-meal-stills.py from the FLEX ingredient stills. */
const mealStills: Record<string, MealStill> = {
  'oats-bowl': baked(require('../../../assets/photos/meals/oats-bowl.jpg')),
  'egg-roti-breakfast': baked(require('../../../assets/photos/meals/egg-roti-breakfast.jpg')),
  'yogurt-fruit': baked(require('../../../assets/photos/meals/yogurt-fruit.jpg')),
  'chicken-bowl': baked(require('../../../assets/photos/meals/chicken-bowl.jpg')),
  'salmon-plate': { source: require('../../../assets/photos/cond_cholesterol.jpg'), aspect: 2 / 3, focusY: 0.5 },
  'dal-roti': baked(require('../../../assets/photos/meals/dal-roti.jpg')),
  'chickpea-salad': baked(require('../../../assets/photos/meals/chickpea-salad.jpg')),
  'paneer-veg': baked(require('../../../assets/photos/meals/paneer-veg.jpg')),
  'lentil-bowl': baked(require('../../../assets/photos/meals/lentil-bowl.jpg')),
  'egg-rice-plate': baked(require('../../../assets/photos/meals/egg-rice-plate.jpg')),
  'chicken-roti': baked(require('../../../assets/photos/meals/chicken-roti.jpg')),
  'banana-oats-snack': baked(require('../../../assets/photos/meals/banana-oats-snack.jpg')),
  'boiled-egg-snack': baked(require('../../../assets/photos/meals/boiled-egg-snack.jpg')),
};

/** Fresh produce in low light, for the shopping list. Also stands in for a recipe that has no photo yet. */
export const marketStill: MealStill = { source: require('../../../assets/photos/meals/market.jpg'), aspect: 2 / 3, focusY: 0.42 };

export function mealStill(recipeId: string): MealStill {
  return mealStills[recipeId] ?? marketStill;
}

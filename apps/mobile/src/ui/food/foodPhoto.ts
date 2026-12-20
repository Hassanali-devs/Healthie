import type { PhotoKey } from '@/src/ui/photos';

const PLAIN_FOODS: [RegExp, PhotoKey][] = [
  [/\bolive oil\b/, 'food_olive_oil'],
  [/\bchicken breast\b/, 'food_chicken'],
  [/\blentil soup\b/, 'food_lentil_soup'],
  [/\b(dal|daal|masoor)\b/, 'food_dal'],
  [/\bchickpeas?\b/, 'food_chickpeas'],
  [/\b(roti|chapati)\b/, 'food_roti'],
  [/\bpaneer\b/, 'food_paneer'],
  [/\b(oats|oatmeal|porridge)\b/, 'food_oats'],
  [/\byogh?urt\b/, 'food_yogurt'],
  [/\bblueberr(y|ies)\b/, 'food_blueberries'],
  [/\bbananas?\b/, 'food_banana'],
  [/\beggs?\b/, 'food_egg'],
  [/\brice\b/, 'food_rice'],
  [/\bspinach\b/, 'food_spinach'],
  [/\bcucumbers?\b/, 'food_cucumber'],
  [/\btomato(es)?\b/, 'food_tomato'],
];

/** Made from the food, but looks nothing like it. */
const MADE_INTO =
  /\b(bread|cake|cakes|crackers?|crisps|chips|muffins?|biscuits?|cookies?|bars?|cereal|noodles?|pasta|pudding|milk|drink|juice|sauce|ketchup|puree|paste|vinegar|flour|curry|masala|wrap|sandwich|burger|pizza|omelette|mayo|mayonnaise|hummus|egg whites?|yolks?|fried|brown|wild|soup|powder)\b/;

/**
 * A photo that really shows this food, or null. One plain food gets its own picture; a dish of several foods only gets
 * one when we have that dish, because a banana is not a smoothie bowl.
 */
export function foodPhotoKey(name: string): PhotoKey | null {
  const value = name.toLowerCase();
  const matches = PLAIN_FOODS.filter(([pattern]) => pattern.test(value));
  if (/\blentil soup\b/.test(value)) return 'food_lentil_soup';
  const single = matches.length === 1 && !MADE_INTO.test(value) && !/\b(and|with|bowl|plate|salad|smoothie|shake)\b|[&+]/.test(value);
  if (single) return matches[0]![1];
  if (/\boil\b/.test(value)) return null;
  if (value.includes('salmon')) return 'salmon';
  if (value.includes('chicken')) return 'chicken';
  if (value.includes('smoothie') || value.includes('shake')) return 'smoothie';
  if (value.includes('salad')) return 'salad_hd';
  return null;
}

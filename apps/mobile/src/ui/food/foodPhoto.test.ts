import { describe, expect, it } from 'vitest';
import { foodPhotoKey } from './foodPhoto';

describe('foodPhotoKey', () => {
  it.each([
    ['Banana', 'food_banana'],
    ['Rolled oats, dry', 'food_oats'],
    ['Cooked white rice', 'food_rice'],
    ['Egg, whole', 'food_egg'],
    ['Whole-wheat roti', 'food_roti'],
    ['Cooked masoor dal', 'food_dal'],
    ['Cooked lentil soup', 'food_lentil_soup'],
    ['Chicken breast, cooked', 'food_chicken'],
    ['Olive oil', 'food_olive_oil'],
    ['Salmon, cooked', 'salmon'],
    ['Chickpea salad bowl', 'salad_hd'],
  ])('shows %s with its own photo', (name, key) => expect(foodPhotoKey(name)).toBe(key));

  it.each(['Banana bread', 'Egg and rice plate', 'Eggplant', 'Yogurt and banana', 'Tomato ketchup', 'Sunflower oil', 'Oat milk', 'Licorice'])(
    'shows no misleading photo for %s',
    (name) => expect(foodPhotoKey(name)).toBeNull(),
  );
});

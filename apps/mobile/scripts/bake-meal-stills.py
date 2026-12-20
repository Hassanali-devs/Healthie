"""Bake one 3:2 still per recipe from the FLEX ingredient stills, so every meal shows its own food.

Usage: python3 scripts/bake-meal-stills.py [--sheet out.jpg]
A real photo of a dish can replace assets/photos/meals/{recipe-id}.jpg at any time; drop its row here when it does.
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

PHOTOS = Path(__file__).resolve().parent.parent / 'assets/photos'
W, H = 1500, 1000
BASE = (6, 9, 10)

# recipe id -> layers from back to front: (food still, size, centre x, centre y)
MEALS = {
    'oats-bowl': [('yogurt', 640, 400, 400), ('blueberries', 700, 1130, 400), ('oats', 860, 740, 600)],
    'egg-roti-breakfast': [('roti', 900, 960, 450), ('egg', 860, 500, 520), ('tomato', 480, 1190, 760)],
    'yogurt-fruit': [('banana', 900, 1010, 470), ('yogurt', 860, 540, 570)],
    'chicken-bowl': [('spinach', 700, 1190, 330), ('rice', 800, 400, 430), ('chicken', 900, 820, 610)],
    'dal-roti': [('roti', 880, 1010, 470), ('dal', 880, 520, 560)],
    'chickpea-salad': [('cucumber', 720, 1130, 420), ('tomato', 640, 350, 400), ('chickpeas', 860, 740, 590)],
    'paneer-veg': [('spinach', 780, 1060, 420), ('paneer', 900, 560, 560)],
    'lentil-bowl': [('cucumber', 800, 1060, 430), ('lentil-soup', 900, 560, 550)],
    'egg-rice-plate': [('spinach', 660, 780, 320), ('rice', 820, 1060, 520), ('egg', 860, 500, 580)],
    'chicken-roti': [('roti', 860, 1020, 420), ('chicken', 920, 560, 580)],
    'banana-oats-snack': [('banana', 860, 1010, 450), ('oats', 880, 540, 570)],
    'boiled-egg-snack': [('egg', 960, 750, 500)],
}


def feather(size):
    """Soft round mask, so a still dissolves into the next one instead of ending in an edge."""
    mask = Image.new('L', (size, size), 0)
    inset = int(size * 0.08)
    ImageDraw.Draw(mask).rounded_rectangle((inset, inset, size - inset, size - inset), radius=int(size * 0.36), fill=255)
    return mask.filter(ImageFilter.GaussianBlur(size * 0.035))


def vignette():
    mask = Image.new('L', (W // 4, H // 4), 0)
    ImageDraw.Draw(mask).ellipse((-50, -60, W // 4 + 50, H // 4 + 60), fill=255)
    return mask.filter(ImageFilter.GaussianBlur(34)).resize((W, H))


def bake(layers):
    canvas = Image.new('RGB', (W, H), BASE)
    for depth, (food, size, cx, cy) in enumerate(layers):
        still = Image.open(PHOTOS / f'food/{food}.jpg').convert('RGB').resize((size, size), Image.LANCZOS)
        behind = len(layers) - 1 - depth
        if behind:
            still = ImageEnhance.Brightness(still).enhance(0.88 ** behind)
        canvas.paste(still, (cx - size // 2, cy - size // 2), feather(size))
    return Image.composite(canvas, Image.new('RGB', (W, H), BASE), vignette())


def market():
    """The produce photo regraded to the FLEX night look: low key, cooler, lit from above. Tops the shopping list."""
    still = Image.open(PHOTOS / 'meal_plate.jpg').convert('RGB').resize((1200, 1800), Image.LANCZOS)
    still = ImageEnhance.Color(still).enhance(0.9)
    still = still.point([int(255 * (v / 255) ** 1.75 * 0.92) for v in range(256)] * 3)
    light = Image.new('L', (300, 450), 70)
    ImageDraw.Draw(light).ellipse((20, 40, 290, 360), fill=255)
    light = light.filter(ImageFilter.GaussianBlur(50)).resize(still.size)
    return Image.composite(still, Image.new('RGB', still.size, BASE), light)


def main():
    out = PHOTOS / 'meals'
    out.mkdir(exist_ok=True)
    baked = {}
    for recipe, layers in MEALS.items():
        baked[recipe] = bake(layers)
        baked[recipe].save(out / f'{recipe}.jpg', quality=88, optimize=True)
    market().save(out / 'market.jpg', quality=86, optimize=True)
    if '--sheet' in sys.argv:
        sheet = Image.new('RGB', (4 * 450, 3 * 300))
        for i, image in enumerate(baked.values()):
            sheet.paste(image.resize((450, 300)), (i % 4 * 450, i // 4 * 300))
        sheet.save(sys.argv[sys.argv.index('--sheet') + 1])


main()

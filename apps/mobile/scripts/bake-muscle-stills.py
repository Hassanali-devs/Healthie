#!/usr/bin/env python3
"""
Bakes the FLEX muscle stills: one photoreal figure (front and back) with a single
muscle group lit in brand lime, one JPG per catalog `primaryMuscle` label.

Run:  python3 scripts/bake-muscle-stills.py [--sex male|female] [--sheet]
      (needs Pillow, numpy, opencv-python)

Male sources live in muscles/source/{front,back}.jpg and bake into muscles/{slug}.jpg.
Female sources live in muscles/source/female/ and bake into muscles/female/{slug}.jpg.

The same two source photos feed every still for that sex, so the athlete never changes
between muscles; only the lit region does. Regions are hand-placed polygons on those
photos — regenerate a source and the polygons for that sex must be re-placed.
"""
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent / 'assets' / 'photos' / 'muscles'
LIME = np.array([199, 255, 50], dtype=np.float32) / 255.0  # #C7FF32
OUT_SIZE = (540, 720)  # 3:4, same framing as the exercise stills

# Polygons were traced on two zoomed crops of each 720x1280 photo. Each frame maps
# crop pixels back to fractions of the full photo: (x0, y0, pixels per 1.0 x, pixels per 1.0 y).
UPPER = (0.15, 0.15, 1280.0, 2275.6)
LOWER = (0.15, 0.40, 1047.0, 1861.8)
UPPER_MID = 450  # body midline, in crop pixels
LOWER_MID = 366

TOP_HALF = (0.14, 0.04, 0.86, 0.58)
BOTTOM_HALF = (0.14, 0.40, 0.86, 0.94)
WHOLE = (0.14, 0.035, 0.86, 0.945)


def mirror(points, mid):
    return [(2 * mid - x, y) for x, y in points]


def pair(points, frame, mid):
    """A traced left-side polygon plus its mirror image across the body midline."""
    return [(frame, points), (frame, mirror(points, mid))]


MALE_FRONT = {
    'shoulders': pair([(215, 165), (262, 160), (275, 215), (262, 275), (225, 300), (185, 290), (180, 235), (195, 190)], UPPER, UPPER_MID),
    'chest': pair([(285, 195), (440, 185), (447, 335), (425, 362), (375, 378), (318, 372), (280, 348), (260, 300), (266, 235)], UPPER, UPPER_MID),
    'biceps': pair([(190, 300), (262, 290), (258, 380), (240, 470), (165, 480), (150, 440), (165, 360)], UPPER, UPPER_MID),
    'forearms': pair([(150, 485), (245, 478), (215, 600), (160, 750), (95, 745), (110, 640), (128, 550)], UPPER, UPPER_MID),
    'core': [(UPPER, [(300, 385), (450, 372), (600, 385), (625, 470), (622, 560), (610, 640), (450, 660), (290, 640), (280, 560), (275, 470)])],
    'quads': pair([(192, 338), (345, 342), (330, 400), (305, 445), (255, 462), (212, 445), (193, 400)], LOWER, LOWER_MID),
    'shins': pair([(195, 560), (290, 560), (292, 650), (270, 800), (225, 805), (205, 700)], LOWER, LOWER_MID),
}

MALE_BACK = {
    'shoulders': pair([(195, 170), (255, 150), (275, 215), (250, 290), (205, 305), (170, 280), (172, 225)], UPPER, UPPER_MID),
    'upperBack': [(UPPER, [(385, 95), (515, 95), (640, 150), (600, 235), (540, 300), (450, 400), (360, 300), (300, 235), (260, 150)])],
    'back': [(UPPER, [(255, 285), (350, 300), (450, 330), (550, 300), (645, 285), (640, 400), (615, 520), (612, 630), (450, 645), (288, 630), (285, 520), (260, 400)])],
    'triceps': pair([(175, 300), (250, 295), (255, 400), (235, 500), (140, 505), (140, 430), (155, 350)], UPPER, UPPER_MID),
    'forearms': pair([(135, 510), (238, 505), (205, 620), (155, 780), (98, 775), (105, 660), (118, 570)], UPPER, UPPER_MID),
    'glutes': pair([(215, 115), (350, 112), (364, 200), (360, 280), (300, 305), (225, 295), (196, 225), (200, 150)], LOWER, LOWER_MID),
    'hamstrings': pair([(192, 335), (345, 340), (320, 430), (290, 520), (205, 520), (195, 430)], LOWER, LOWER_MID),
    'calves': pair([(198, 535), (292, 535), (288, 640), (265, 760), (215, 765), (185, 680), (180, 600)], LOWER, LOWER_MID),
}

# Female athlete wears a crop top + shorts — chest/upper-back light the fabric; core is the
# visible midriff; glutes light the shorts. Arms and legs stay on skin.
FEMALE_FRONT = {
    'shoulders': pair([(200, 180), (255, 165), (280, 230), (265, 295), (220, 315), (175, 295), (170, 235)], UPPER, UPPER_MID),
    'chest': pair([(275, 230), (440, 220), (450, 380), (420, 420), (360, 435), (300, 420), (265, 370), (260, 290)], UPPER, UPPER_MID),
    'biceps': pair([(175, 310), (255, 300), (255, 390), (235, 470), (155, 480), (145, 430), (155, 360)], UPPER, UPPER_MID),
    'forearms': pair([(145, 490), (240, 480), (215, 600), (165, 760), (100, 750), (110, 640), (125, 550)], UPPER, UPPER_MID),
    'core': [(UPPER, [(305, 500), (450, 490), (595, 500), (615, 560), (610, 640), (580, 700), (450, 715), (320, 700), (290, 640), (285, 560)])],
    'quads': pair([(185, 340), (340, 345), (325, 420), (300, 500), (250, 520), (205, 500), (185, 420)], LOWER, LOWER_MID),
    'shins': pair([(190, 560), (285, 560), (288, 660), (268, 820), (220, 825), (195, 700)], LOWER, LOWER_MID),
}

FEMALE_BACK = {
    'shoulders': pair([(185, 175), (250, 155), (275, 225), (250, 300), (200, 315), (160, 285), (162, 230)], UPPER, UPPER_MID),
    'upperBack': [(UPPER, [(360, 120), (540, 120), (640, 180), (600, 280), (540, 340), (450, 420), (360, 340), (300, 280), (260, 180)])],
    'back': [(UPPER, [(250, 300), (350, 320), (450, 350), (550, 320), (650, 300), (640, 420), (615, 560), (610, 660), (450, 675), (290, 660), (285, 560), (260, 420)])],
    'triceps': pair([(165, 310), (250, 305), (255, 410), (235, 510), (140, 515), (135, 430), (150, 360)], UPPER, UPPER_MID),
    'forearms': pair([(130, 520), (235, 515), (205, 640), (155, 790), (95, 785), (105, 670), (115, 580)], UPPER, UPPER_MID),
    'glutes': pair([(205, 100), (355, 98), (366, 200), (360, 285), (300, 305), (220, 295), (190, 215), (192, 140)], LOWER, LOWER_MID),
    'hamstrings': pair([(190, 320), (345, 325), (325, 420), (295, 520), (210, 520), (190, 420)], LOWER, LOWER_MID),
    'calves': pair([(195, 540), (290, 540), (285, 650), (262, 780), (215, 785), (185, 680), (180, 600)], LOWER, LOWER_MID),
}

STILLS = [
    ('chest', 'front', ['chest'], TOP_HALF),
    ('shoulders', 'front', ['shoulders'], TOP_HALF),
    ('biceps', 'front', ['biceps'], TOP_HALF),
    ('grip', 'front', ['forearms'], TOP_HALF),
    ('core', 'front', ['core'], TOP_HALF),
    ('quads', 'front', ['quads'], BOTTOM_HALF),
    ('upper-back', 'back', ['upperBack'], TOP_HALF),
    ('back', 'back', ['back'], TOP_HALF),
    ('triceps', 'back', ['triceps'], TOP_HALF),
    ('glutes', 'back', ['glutes'], BOTTOM_HALF),
    ('hamstrings', 'back', ['hamstrings'], BOTTOM_HALF),
    ('calves', 'back', ['calves'], BOTTOM_HALF),
    ('full-body', 'front', ['shoulders', 'chest', 'biceps', 'forearms', 'core', 'quads', 'shins'], WHOLE),
]


def load(source_dir, view):
    return np.asarray(Image.open(source_dir / f'{view}.jpg').convert('RGB'), dtype=np.float32) / 255.0


def luminance(rgb):
    return rgb[..., 0] * 0.2126 + rgb[..., 1] * 0.7152 + rgb[..., 2] * 0.0722


def silhouette(rgb):
    """The figure, cut from the black studio void."""
    solid = (cv2.GaussianBlur(luminance(rgb), (0, 0), 1.5) > 0.045).astype(np.uint8)
    solid = cv2.morphologyEx(solid, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    return solid.astype(np.float32)


def region(shape, polygons):
    height, width = shape
    canvas = Image.new('L', (width, height), 0)
    draw = ImageDraw.Draw(canvas)
    for (x0, y0, per_x, per_y), points in polygons:
        draw.polygon([((x0 + x / per_x) * width, (y0 + y / per_y) * height) for x, y in points], fill=255)
    return np.asarray(canvas, dtype=np.float32) / 255.0


def light(rgb, mask):
    """Tint `mask` lime while keeping the photo's own shading, and let the rest fall back."""
    body = silhouette(rgb)
    mask = cv2.GaussianBlur(mask * body, (0, 0), 6.0) * cv2.GaussianBlur(body, (0, 0), 1.2)
    mask = np.clip(mask * 1.15, 0.0, 1.0)[..., None]

    lum = luminance(rgb)[..., None]
    rest = (rgb * 0.6 + lum * 0.4) * 0.82
    lit = LIME * np.clip(lum * 1.5 + 0.08, 0.0, 1.0)
    out = rest * (1.0 - mask) + (rgb * 0.2 + lit * 0.8) * mask

    glow = cv2.GaussianBlur(mask[..., 0], (0, 0), 20.0)[..., None] * 0.22
    out = 1.0 - (1.0 - out) * (1.0 - LIME * glow)
    return np.clip(out, 0.0, 1.0)


def crop(rgb, box):
    height, width = rgb.shape[:2]
    x0, y0, x1, y1 = box
    image = Image.fromarray((rgb * 255.0 + 0.5).astype(np.uint8)).crop((round(x0 * width), round(y0 * height), round(x1 * width), round(y1 * height)))
    target = OUT_SIZE[0] / OUT_SIZE[1]
    if image.width / image.height < target - 0.01:
        padded = Image.new('RGB', (round(image.height * target), image.height), (0, 0, 0))
        padded.paste(image, ((padded.width - image.width) // 2, 0))
        image = padded
    return image.resize(OUT_SIZE, Image.LANCZOS)


def main():
    sex = 'female' if '--sex' in sys.argv and 'female' in sys.argv[sys.argv.index('--sex') + 1 :] else 'male'
    if sex == 'female':
        source_dir = ROOT / 'source' / 'female'
        out_dir = ROOT / 'female'
        regions = {'front': FEMALE_FRONT, 'back': FEMALE_BACK}
    else:
        source_dir = ROOT / 'source'
        out_dir = ROOT
        regions = {'front': MALE_FRONT, 'back': MALE_BACK}

    out_dir.mkdir(parents=True, exist_ok=True)
    sources = {view: load(source_dir, view) for view in ('front', 'back')}
    baked = []
    for slug, view, lit, box in STILLS:
        rgb = sources[view]
        shape = rgb.shape[:2]
        mask = np.clip(sum(region(shape, regions[view][name]) for name in lit), 0.0, 1.0)
        image = crop(light(rgb, mask), box)
        image.save(out_dir / f'{slug}.jpg', quality=86, optimize=True, progressive=True)
        baked.append((slug, image))
        print(f'{sex}/{slug}.jpg')

    if '--sheet' in sys.argv:
        columns = 5
        rows = -(-len(baked) // columns)
        cell = (270, 360)
        sheet = Image.new('RGB', (columns * cell[0], rows * cell[1]), (26, 26, 26))
        for index, (slug, image) in enumerate(baked):
            tile = image.resize((cell[0] - 12, cell[1] - 12), Image.LANCZOS)
            ImageDraw.Draw(tile).text((8, 8), f'{sex} {slug}', fill=(255, 255, 255))
            sheet.paste(tile, ((index % columns) * cell[0] + 6, (index // columns) * cell[1] + 6))
        path = f'/tmp/flex-muscle-sheet-{sex}.png'
        sheet.save(path)
        print(path)


if __name__ == '__main__':
    main()

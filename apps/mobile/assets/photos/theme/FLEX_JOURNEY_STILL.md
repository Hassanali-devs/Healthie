# FLEX journey hero still style

Locked visual system for multi-week transformation journey heroes (Train featured list + journey detail). Same brand anchors as exercise stills — black void, lime rim — but the *story* must match the journey outcome, not a generic gym flex.

## Brand anchors

- Background: pure deep black / charcoal void (`#000000`–`#0A0A0A`)
- Accent light: neon lime `#C7FF32` (rim / arc only — never flooding the frame)
- Apparel: cool desaturated graphite; muted skin tones; no logos or text
- Framing: vertical 3:4, cinematic fitness-app hero crop

## Prompt stem (prepend to every journey hero)

```
FLEX fitness brand still, photoreal cinematic journey hero for {JOURNEY}, vertical 3:4, deep black studio void background, thin neon lime #C7FF32 rim light on silhouette edge, cool desaturated graphite apparel, muted skin tones, soft dramatic key light, no logos, no text, no clutter, consistent cinematic fitness-app hero
```

## Outcome stories (required)

| Journey id | Story the still must sell |
|---|---|
| `90-days-hot` | Fat-to-fit: same adult twice — softer higher-body-fat stand (before) → lean athletic mid-rep reshape (after). Clear waist/belly contrast. |
| `sugar-steady-12` | Calm steady energy: moderate walk or light strength, never HIIT intensity |
| `desi-plate-reset` | Approachable mid-transformation squat / home move — sustainable reshape, not shredded bodybuilder |
| `lean-strong-8` | Progressive strength recomp — compound press or pull mid-rep |
| `home-shape-60` | Apartment-friendly bodyweight (push-up / floor work), no machines |
| `heart-light-pace` | Lower intensity — gentle mobility / stretch, breathing-aware |
| `pcos-steady` | Consistency strength — calm goblet squat or similar, sustainable not burnout |
| `beginner-rebuild-6` | Form-first beginner squat / activation, approachable physique |

## Must avoid

- Generic barbell-curl / muscle-flex leftovers that ignore the journey outcome
- Reusing unrelated condition/fuel stills as journey heroes
- Outdoor golden-hour lifestyle stock
- Text, “before/after” captions, watermarks, UI chrome

## File layout

- Heroes: `journeys/{journey-id}.jpg`
- Style reference: `theme/style_reference.jpg`
- App wiring: `photos.ts` → `journeyPhotos` / `journeyStill()`

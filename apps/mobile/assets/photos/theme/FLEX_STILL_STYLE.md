# FLEX exercise still style

Locked visual system for all generated exercise thumbnails. Every still must match this bible so the workout list reads as one brand, not a stock collage.

## Brand anchors

- Background: pure deep black / charcoal void (`#000000`–`#0A0A0A`)
- Accent light: neon lime `#C7FF32` (rim light, edge glow, subtle floor bounce only — never flooding the frame)
- Surface cards in-app: `#1A1A1A` — stills should sit cleanly against that charcoal

## Look

- Photoreal athletic figure mid-rep, form clearly readable at small card crop
- Vertical portrait framing (3:4), subject fills most of the frame, medium shot
- Soft dramatic studio lighting + thin lime rim on one silhouette edge
- Cool desaturated skin and clothing; muted graphite apparel; no loud logos or brand marks
- Minimal set: empty dark studio floor, no gym clutter, no mirrors, no windows, no text
- Same camera height / lens feel across the set (slightly below eye level, 50mm-ish)

## Must avoid

- Golden-hour / sunset / outdoor lifestyle stock vibes
- Black-and-white documentary grain mixed with color shots
- Close-ups of feet, hands, or equipment that hide the movement
- Neon fill that turns the whole image green
- Watermarks, UI chrome, captions, arrows, anatomy overlays

## Prompt stem (prepend to every exercise)

```
FLEX fitness brand still, photoreal athletic adult demonstrating {EXERCISE}, mid-rep pose clearly readable, vertical 3:4 medium shot, deep black studio void background, thin neon lime #C7FF32 rim light on silhouette edge, cool desaturated graphite apparel, muted skin tones, soft dramatic key light, no logos, no text, no clutter, consistent cinematic fitness-app thumbnail
```

## Athletes by sex

Profile `sex` (`female` | `male`) picks which athlete set the workout UI shows. Null / unknown keeps the male set (the original stills).

- Male exercise stills: `exercises/{id}.jpg`
- Female exercise stills: `exercises/female/{id}.jpg` — same poses and lighting, female athlete in graphite crop top + shorts
- Both sets share the prompt stem above; keep one consistent face per sex across the whole catalog

## Muscle stills

The "Targets" picture on the exercise screen: the same athlete, standing, with one muscle group lit in lime. This is the one place a highlight over the body is allowed; exercise stills stay overlay-free.

- Male sources: `muscles/source/{front,back}.jpg` → bake into `muscles/{slug}.jpg`
- Female sources: `muscles/source/female/{front,back}.jpg` → bake into `muscles/female/{slug}.jpg`
- Bake: `python3 scripts/bake-muscle-stills.py [--sex male|female] [--sheet]`
- The lit region is a lime tint that keeps the photo's own shading; the rest of the body is dimmed, not hidden.
- Upper-body muscles use the head-to-hip crop, lower-body muscles the hip-to-feet crop, full body the whole figure. All 3:4.
- A new `primaryMuscle` label needs a region and a row in the script's `STILLS`, a re-bake for each sex, and entries in `musclePhotos` / `musclePhotosFemale`.

## File layout

- Style reference: `theme/style_reference.jpg`
- Exercise stills: `exercises/{id}.jpg` (male) and `exercises/female/{id}.jpg` (36 each)
- Exercise videos: see `theme/FLEX_VIDEO_STYLE.md` — `exercises/videos/{id}.mp4` and `exercises/videos/female/{id}.mp4`
- Muscle stills: `muscles/{slug}.jpg` (male) and `muscles/female/{slug}.jpg` (13 each)
- Journey heroes: see `theme/FLEX_JOURNEY_STILL.md` — `journeys/{journey-id}.jpg`
- App wiring: `photos.ts` → `exerciseStill(..., sex)`, `exerciseVideo(id, sex)`, `muscleStill(label, sex)`, `programStill(program, sex)`, `sessionStill(label, ids, sex)`, `journeyStill(journey)`

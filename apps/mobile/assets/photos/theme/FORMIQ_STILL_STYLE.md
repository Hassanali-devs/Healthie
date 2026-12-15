# FORMIQ exercise still style

Locked visual system for all generated exercise thumbnails. Every still must match this bible so the workout list reads as one brand, not a stock collage.

## Brand anchors

- Background: pure deep black / charcoal void (`#000000`–`#0A0A0A`)
- Accent light: neon lime `#C8FF32` (rim light, edge glow, subtle floor bounce only — never flooding the frame)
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
FORMIQ fitness brand still, photoreal athletic adult demonstrating {EXERCISE}, mid-rep pose clearly readable, vertical 3:4 medium shot, deep black studio void background, thin neon lime #C8FF32 rim light on silhouette edge, cool desaturated graphite apparel, muted skin tones, soft dramatic key light, no logos, no text, no clutter, consistent cinematic fitness-app thumbnail
```

## File layout

- Style reference: `theme/style_reference.jpg`
- Exercise stills: `exercises/{exercise-id}.jpg` (36 catalog movements)
- App wiring: `apps/mobile/src/ui/photos.ts` → `exercisePhotos` / `exerciseStill(id)`

# FLEX exercise video style

Locked visual system for AI demos animated from FLEX exercise stills. Clips must read as the same brand as `FLEX_STILL_STYLE.md` — same athlete, lighting, and framing — just with readable motion.

## What these clips are

- Short (~6s) looping demos, muted by default
- Animated from the matching still under `exercises/{id}.jpg` or `exercises/female/{id}.jpg`
- Honest product copy until a trainer reviews form: **AI demo · form not trainer-reviewed**
- Not a substitute for licensed, trainer-signed instructional video

## Brand anchors (match stills)

- Background: deep black / charcoal void
- Accent: thin neon lime `#C7FF32` rim light only
- Apparel: cool desaturated graphite; female set uses crop top + shorts
- Camera: locked, no zoom / pan / whip cuts
- Framing: vertical 3:4 medium shot, subject fills most of the frame

## Motion rules

- One clear rep or a stable hold (plank / side-plank / wall-sit)
- Smooth, controlled tempo — no speed ramps, no morphing limbs
- Micro-breathing OK on isometric holds
- Form must stay readable at card crop size

## Must avoid

- Different face or body than the still’s athlete
- Outdoor / lifestyle gym backgrounds
- Text, logos, UI chrome, arrows, anatomy overlays
- Lime fill washing the whole frame
- Camera orbit, zoom pulses, or flashy transitions

## Prompt stem

```
Photoreal athletic adult demonstrating {EXERCISE} from the reference still.
Smooth controlled form, deep black studio void, thin neon lime #C7FF32 rim light,
cool desaturated graphite apparel, muted skin tones, soft dramatic key light.
Locked camera, no zoom, no pan. No logos, no text, no clutter.
Cinematic fitness-app exercise demo, form clearly readable.
```

For holds (plank, side-plank, wall-sit): emphasize micro-breathing and a rigid hold instead of reps.

## File layout

- Male: `exercises/videos/{id}.mp4`
- Female: `exercises/videos/female/{id}.mp4`
- App wiring: `photos.ts` → `exerciseVideos` / `exerciseVideosFemale` → `exerciseVideo(id, sex)`
- UI: `DemoVideo` on the exercise screen; falls back to `DemoStill` when no clip

## Adding a clip

1. Animate the matching still (image-to-video, 6s, 3:4, 720p).
2. Save under the paths above.
3. Register the `require(...)` in `exerciseVideos` and/or `exerciseVideosFemale`.
4. Spot-check identity + form before treating it as shippable instruction.

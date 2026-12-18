# Motion implementation
Use the existing native navigation/animation stack and frame-synced animations; no GIF for real metrics. Reduce Motion substitutes short fades or immediate changes. No continuous glow or bouncing digits.

| Trigger | Timeline |
|---|---|
| Run entry | 240ms native push + fade; interactive back |
| Mode / segmented control | 180ms sliding pill; content crossfade |
| Countdown | 3 one-second ticks, stroke progress, digit scale 1.10→1; optional haptic / voice; recording starts on GO not animation end |
| Live route | 250–450ms append accepted segment, retain gaps; marker interpolation only between measured positions, do not extrapolate |
| GPS lock | brief 150ms status fade, no repeating pulse |
| Metrics | 120ms crossfade only when useful; tabular digits; no screen-reader announcements every tick |
| Stats panel | 280ms native sheet or page, same session and map state |
| Pause/resume | 150–180ms state switch; immediate recorder transition; optional single haptic |
| Finish | 250ms confirmation sheet; 350ms result reveal and route fit |
| Replay | time-indexed path with seek, play/pause and 1x/2x speed; real timestamps only |
| Achievement | 350ms subtle scale and fade only for confirmed unlock |

Visual storyboard is references/07-motion-storyboard.png. Use assets/graphics/countdown-ring.svg and terrain-wave.svg as separate visual references; draw animated ring natively, not as static screenshot. No ambient animation on active map that wastes battery.

# Screen and component specifications
Base viewport 390×844 logical dp. Native safe areas; no mock status bars or phone frames. Spacing 16/20dp, 12dp gap, rounded 16–22dp surfaces, text 14–16sp, headings 28–36sp, distance 52–64sp, tabular digits. Use cinematic imagery only in Hub and countdown; map is the hero for tracking. Small screen: reduce decorative areas, never primary hit targets.

| Screen | Content and interaction |
|---|---|
| 01 Home insertion | Existing Home remains. Run row with icon, title, description, chevron. Resume replaces start when applicable. |
| 02 Run Hub | Cinematic rear runner header, Outdoor, Indoor, Walk, optional supported modes, Log and Achievements access. No greeting or global nav clone. |
| 03 Setup | Quick / Goal / Intervals (only if supported); goal type mutually exclusive unless multi-goal supported. Optional target pace, coach audio, auto-pause, selected route if real, start CTA. GPS permissions on demand. |
| 04 Countdown | Back runner concept, ring, 3–2–1, goal label, cancel, honest readiness. |
| 05 Live Map | Map 45–55% viewport, thin lime recorded route, start/current marker, recenter, GPS label, distance prominent, active time, pace, kcal, optional HR, elevation sparkline if measured. Bottom lock/pause/finish controls, expanded stats access. |
| 06 Live Stats | Stats/Splits/Map segments; large values, chart and accessible labels; controls continue from same session. |
| 07 Pause | Retain map snapshot dimmed; distance/time/avg pace. Resume prominent; end and discard require deliberate confirmation. |
| 08 Complete | Actual route thumbnail, distance, active time, average pace, energy, optional achievement; Save, Details, replay, Share. Save idempotently. |
| 09 Detail | Saved route with replay, tabs Overview/Splits/Analysis, pace, HR, elevation and cadence charts where available, source and date. |
| 10 Splits | 1km or mile intervals, partial last split separate, pace/HR/elevation, fastest completed split. |
| 11 Run Log | Type filters, date range, grouped records, total count/distance, tap opens saved detail. Manual log action + empty state. Indoor record icon instead of map. |
| 12 Achievements | Distance milestones earned/locked, detail and progress, no fake unlock. |

## Additional sheets/states (not depicted in core artwork)
Permission education, weak GPS, GPS unavailable, pace goal edit, audio preferences, map controls, screen control lock with accessible unlock, finish and discard confirmation, manual log, share privacy, sync retry, indoor distance edit, interrupted session recovery. Use standard native sheets with same palette.

## Reusable components
RunEntryCard, RunHero, ModeRow, GoalSelector, SettingsRow, CountdownRing, RunMap, MetricGroup, LiveControlDock, StatTile, ChartPanel, SplitTable, RoutePreview, LogRow, BadgeTile, StateBanner, ConfirmSheet. Compose native views; all titles and numbers are live text. Never crop icons from screenshots or use mock route thumbnails for real sessions.

# Product and release plan — FORMIQ AI v4

## Product definition
A daily fitness operating system, for adults from beginners to experienced gym members, for iOS and Android. The central loop is plan → train/eat/move/recover → confirm records → understand trends → propose a better plan. The goal is comprehensive useful tracking, not an unsubstantiated 100% accuracy claim. Working name FORMIQ AI, not trademark cleared. Launch English first, architecture localization-ready including Pakistani and global food data, units and timezone.

## Product architecture
- Mobile: Expo/React Native/TypeScript, native dev builds, Expo Router, Reanimated, platform native blur/navigation, SQLite local-first workout/meal logs, secure storage, native health and camera adapters.
- API: Fastify TypeScript, PostgreSQL/Supabase Auth, private object storage, job queue, shared Zod/OpenAPI contracts, RLS, offline outbox, no secrets in app. Imported health data local by default; cloud sync ordinary manual logs only with consent and policy compliance.
- AI: deterministic rules for targets, progression, validation and calculations; local wearable-derived readiness; LLM for contextual coaching on permitted data, food ingredient drafts, plan proposals and summaries. Approve before changing plans/targets. Retrieval from reviewed catalog. No medical diagnosis or guaranteed results. Camera inference on device; confidence gates, manual edit.
- Content: licensed, trainer-reviewed exercise videos and clear instructions, recipes with verified ingredients/nutrient sources, source attribution, captions and localization; photo assets in this folder are concept-only, not validated exercise media.

## Scope and prioritization
| Workstream | Launch essential | Expansion |
|---|---|---|
| Training | Adaptive schedule, exercise video guide, set/rest tracker, manual logs, history, PRs | Supersets, custom programs, validated form coach, voice/rep automation |
| Nutrition | Food search, manual/custom foods, barcode, calorie/macros, meal guide, hydration | AI photo/voice, regional recipe decomposition, grocery list, swaps |
| Progress | Weight/measurements, strength, trend charts, private optional photos | Weekly AI report, advanced comparative insights |
| Health | Apple HealthKit and Android Health Connect, Samsung Health setup, source attribution and privacy | Direct Samsung SDK if approved; Apple Watch and Galaxy Watch companion apps |
| Coach | Plan proposals with deterministic safeguards and user confirmation | Context-rich voice, adaptive coaching, more supported local signals |
| Commercial | Free core features, premium optional advanced AI, store subscriptions, account/privacy/support | More premium programs and curated content |

## Delivery phases and exit criteria
0. **Foundation:** audit repo, establish design tokens, route inventory, architecture decisions, CI, 61 reference routes staged by vertical slice, physical-device HealthKit/Health Connect proof of concept. Exit: both platforms build; screenshot comparison; no visual clipping; documented native blockers.
1. **Training + health alpha:** auth/onboarding, plan, catalog, offline workout logging and recovery after app kill, health permissions and read sync, Samsung Health setup. Exit: real records, no duplicate data, physical iPhone and Samsung validation; manual flow independent of permission.
2. **Nutrition + progress:** food search, portions, calories/macros, recipe and hydration, weight history, recovery check-ins. Exit: deterministic nutrient arithmetic, verified sources, daily totals and editable records.
3. **AI coaching:** contextual manual-log coach, plan proposals and safety, AI food recognition review, meal planning, usage caps. Exit: validation and consent tests; no unauthorized writes or invented records.
4. **Advanced sensors:** improve sync/write-back and dedupe; direct Samsung only with approval; validated on-device exercise tracking starting with bodyweight squat and push-up. Exit: confidence thresholds and accuracy/battery tests; unsupported exercises clearly disabled.
5. **Launch:** subscriptions, admin content review, privacy and deletion/export, testing, accessibility, security review, TestFlight/Play internal releases. Exit: real device evidence, store review requirements, licensed production videos, privacy declarations, no placeholder features represented as live.

## Core acceptance criteria
- 61 individual portrait designs translated into native components. Each screen supports safe areas, dynamic fonts, dark/light appearance, small phones, 44pt/48dp controls and readable content; tab and sheet navigation behave natively. No screenshot-as-app or WebView.
- Complete flows from onboarding → plan → logged workout → history; food search/scan → review → daily totals; weight entry → progress chart; health consent → sync → revoke; coach proposal → confirm/reject.
- Missing/partial/denied/stale data has visible fallback. Record origin and units. Never make false claims about automatic tracking or Samsung approval.
- Secure multi-tenant data, no raw health records in logs or ads, no unauthorized upload to AI, source-specific permission controls, privacy export/delete.
- Fixture, unit, API/RLS, E2E and physical device checks. Keep `PLAN.md` current, report blockers, and ship incrementally. No automatic app store submission without authorization.

## Design handoff
The 61 PNG files are exact 402 × 874 pt reference viewports exported at 3×. Use `design/screen-manifest.json`, `design/design-tokens.json`, editable HTML/CSS and `assets/`. Layouts are light-first with indigo accent, porcelain surfaces, realistic generated photography, and restrained translucent navigation. Use system Apple typography, actual native Liquid Glass where available, accessible opaque fallback and appropriate Android navigation. Reference illustrations, pose overlay, food estimates, names, measurements and connected states are fictional. Screens do not constitute functional UI or native integration evidence. Production assets require content and rights review.

## Business measures
Activation (accepted plan and first workout), weekly completed sessions, logging latency, 7/30-day retention, meal correction rate, coach proposal acceptance/rejection, sync error/deduplication rate, crash-free sessions, AI cost per active user. Do not optimize for compulsive logging, body shame or extreme dietary restriction. Set targets only after baseline and real-world evaluation.

## V4 supplemental UI scope
Screens 21–61 are grouped into auth/personalization, training management, nutrition, progress and device/account flows. Implement routes and acceptance criteria in `SCREEN_ROUTE_AND_STATE_MAP.md`, including mandatory state variants, and stage delivery by vertical slice rather than building all screens as inert placeholders.

61 reference designs are baseline coverage, not a production cap. Add all screens, sheets and states needed and maintain traceability. Weekly Insights (61) integrates confirmed training/nutrition logs and local optional health coverage.

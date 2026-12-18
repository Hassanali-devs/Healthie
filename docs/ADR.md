# Architecture decisions

## ADR-1 — Expo SDK 58, not SDK 59, for this scaffold
On 14 Dec 2026, `create-expo-app` installed the official `tabs@sdk-58` template: Expo `~58.1.3`, React Native `0.88.2`, React `19.3.0`. Expo SDK 59 (`expo@59.0.1`, React Native 0.89) was published 9–12 Dec 2026, and the official tabs template had not moved to it. SDK 58 is the compatible baseline this repo builds. Revisit SDK 59 when its template and `expo-doctor` agree.

## ADR-2 — pnpm workspace, Fastify API, local SQLite first
The repo is a pnpm workspace. The phone app is Expo Router. The API is Fastify and does not accept imported health payloads. Workouts, meals, accounts, and plans persist in on-device SQLite. Supabase SQL is drafted and not applied. There is no hosted project in this slice.

## ADR-3 — Deterministic engines, not an LLM, own the numbers
`@flex/fitness-engine` calculates nutrients, energy estimates, plans, load suggestions, records, and weekly coverage. The coach reply in this slice is that same module. A remote model is not called. Proposals do nothing until the person applies them.

## ADR-4 — Native HealthKit / Health Connect; never invent samples
Apple HealthKit (iOS) and Android Health Connect are linked through on-device adapters. Daily aggregates for steps, active energy, workouts, sleep, and weight stay in SQLite. Step sync advances `provider_cursors` with a bounded lookback. Coach brief/context may cite **local** imported steps/sleep summary labels only — never raw HealthKit payloads to a remote LLM. Screens show honest access states (`notRequested`, `available`, `noData`, `error`, …) and never invent steps, sleep, or a fake connected badge. Permission dialogs alone do not mark a provider `available` — only a verified read does. Device proof on a physical phone remains required. The coach API still rejects `importedHealth`. Direct Samsung Health SDK remains off until partner approval, package name, and release signing are real.

## ADR-5 — Device account is not production identity
Sign-in checks a salted SHA-256 hash in SQLite and a session id in secure storage (localStorage on web). That is enough to keep one person’s logs on one device. It is not a production password store, email delivery system, or multi-device account. The verify and reset screens say when the code exists only because no mail provider is configured.

## ADR-6 — Fixture foods are labeled approximate; USDA when keyed
Search uses bundled per-100 g values marked `fixture-approximate` as the offline fallback. When `USDA_FDC_API_KEY` is set, `GET /v1/foods/search` proxies USDA FoodData Central and maps rows to `{ id, name, source:'usda-fdc', per100g, allergens:[], note }` with attribution. Recipe allergen filters are hard exclusions and are not a label-safety guarantee.

## ADR-7 — Local notifications first; remote push later
Diet/workout/health nudges use `expo-notifications` local schedules. `enableBackgroundRemoteNotifications` stays false until APNs/FCM store credentials exist. Do not fake remote push.

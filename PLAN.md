# FLEX implementation plan

Updated 14 Dec 2026 after the first runnable slice. Reference IDs stay stable. Production routes can exceed the 61 designs. Status means what this repository actually does, not what the PNG shows.

## Decisions

- Expo SDK 58 / React Native 0.88.2, pinned to the official tabs template. SDK 59 exists and is not the template default yet. See `docs/ADR.md`.
- Local SQLite is the source of truth for accounts, plans, workouts, meals, and check-ins.
- Health reads and writes are not implemented. Screens say so and do not fill missing steps or sleep.
- Numbers come from `@flex/fitness-engine`. The coach's words come from Claude through the FLEX API once the person allows it, otherwise from on-device rules. See `docs/ADR.md` ADR-8.

## Phase status

| Phase | Exit this slice | Evidence |
|---|---|---|
| 0 Foundation | Monorepo, tokens, routes, theme, CI workflow | `pnpm test` 16 passing, `pnpm --filter @flex/mobile typecheck` clean. Native device build not run. |
| 1 Training alpha | Onboarding, plan confirm, offline set logging | Implemented on device SQLite. Not verified on a physical phone. |
| 1 Health alpha | HealthKit and Health Connect read | Adapters exist; step cursors + coach cites local aggregates. Device proof required on a physical iPhone. |
| 2 Nutrition | Search, servings, diary, water, targets | Fixtures offline; USDA FDC via API when `USDA_FDC_API_KEY` is set. |
| 3 Coach | Proposals require apply; firm stance (no default shorten); diet plan + brief | On-device rules + optional LLM; brief on Coach/Today. |
| 4 Sensors | Write-back, pose | Not implemented. |
| 5 Launch | Store, export/delete, privacy copy | Export and local delete work. Store billing does not. Do not submit. |

## Route registry

| ID | Route | Status | Test |
|---|---|---|---|
| 01 | `/(auth)/welcome` | Working. Get started creates an account first so the draft has an owner. | Not device-tested |
| 02 | `/(onboarding)/goal` | Working. Choice persists. | Engine + screen |
| 03 | `/(onboarding)/profile` | Working. Under 18 is rejected. Height and weight optional. | Not device-tested |
| 04 | `/(onboarding)/plan` | Working. Plan is inactive until confirm. Calorie estimate is opt-in. | `buildWeeklyPlan` tests |
| 05 | `/(tabs)/today` | Working from real logs. Steps and sleep show an em dash, not sample numbers. | Not device-tested |
| 06 | `/(tabs)/train` | Working week from the accepted plan. | Not device-tested |
| 07 | `/exercise/library` | Working search and filters. Video marked not licensed. | Not device-tested |
| 08 | `/exercise/[id]` | Draft cues. States that text is not trainer-reviewed. | Not device-tested |
| 09 | `/workout/active/[id]` | Sets write to SQLite before the screen changes. | Not device-tested |
| 10 | `/workout/form/live` | Blocked. Camera stays off. No frames captured. | Not implemented |
| 11 | `/workout/summary/[id]` | Saves completed status. No health write-back. | Not device-tested |
| 12 | `/(tabs)/fuel` | Confirmed meals only. | Nutrient tests |
| 13 | `/nutrition/scan` | No upload and no invented foods. Manual path works. | Not implemented vision |
| 14 | `/nutrition/scan/review` | Empty review. Does not log a guess. | Not implemented vision |
| 15 | `/nutrition/meal-plan` | Versioned weekly diet plan: generate/accept, train/rest coupling, swap, log planned, groceries from active plan. | Diet plan engine tests |
| 16 | `/(tabs)/progress` | Weight trend from saved weigh-ins. | Not device-tested |
| 17 | `/recovery` | Check-in only. Sleep called unavailable. | Readiness test |
| 18 | `/(tabs)/coach` | Firm coach stance + daily brief triage; diet/train gaps named first; ease only on request. | `coachConversation` / brief tests |
| 19 | `/settings/health` | Platform rows. No connected badge. | Not device-tested |
| 20 | `/settings` | Profile, links, logout. | Not device-tested |
| 21 | `/(auth)/sign-in` | Local credentials. | Not device-tested |
| 22 | `/(auth)/sign-up` | Adult and consent required. | Not device-tested |
| 23 | `/(auth)/verify` | Code expiry and resend cooldown. Code is on screen because mail is not configured. | Not device-tested |
| 24 | `/(auth)/reset` | Same message whether or not the email exists. | Not device-tested |
| 25 | `/(onboarding)/training` | Equipment, days, duration. | Plan tests |
| 26 | `/(onboarding)/constraints` | Optional tags. Not a diagnosis. | Knee-filter test |
| 27 | `/(onboarding)/nutrition` | Allergens hard-filter recipes. | Allergen test |
| 28 | `/(onboarding)/permissions` | Optional Connect Apple Health + continue without. | Device proof pending |
| 29 | `/workout/template/[id]` | Plan day preview and start. | Not device-tested |
| 30 | `/workout/builder` | Saves a template. Starting that template from Train is not wired yet. | Partial |
| 31 | `/exercise/filters` | Combine and reset. | Not device-tested |
| 32 | `/workout/swap` | Completed sets are kept. | Not device-tested |
| 33 | `/workout/set/edit` | Validates and writes SQLite. | Not device-tested |
| 34 | `/workout/rest` | Uses the saved deadline. | `restRemaining` test |
| 35 | `/workout/history` | Grouped by local date. Discarded sessions hidden. | Not device-tested |
| 36 | `/workout/history/[id]` | Snapshot plus delete. | Not device-tested |
| 37 | `/workout/records` | Same exercise and rep count only. | `comparableRecord` test |
| 38 | `/workout/form/setup` | Explains the feature is off. | Not implemented |
| 39 | `/nutrition/search` | Merges API (USDA when keyed) with local customs; caches USDA rows. | API + mapping tests |
| 40 | `/nutrition/barcode` | No camera read and no guessed product. | Not implemented |
| 41 | `/nutrition/food/[id]` | Grams recalculate before save. | `nutrientsForGrams` test |
| 42 | `/nutrition/custom-food` | Rejects negative nutrients. | Not device-tested |
| 43 | `/nutrition/diary` | Remove updates the day total. | Not device-tested |
| 44 | `/nutrition/recipes/[id]` | Scales 1–12 servings. | `scaleRecipe` test |
| 45 | `/nutrition/groceries` | Consolidated, checkboxes saved. | Grocery test |
| 46 | `/nutrition/water` | Add and undo. No prescribed target. | Not device-tested |
| 47 | `/nutrition/goals` | Bounds checked. Hide calories. | `validateNutritionGoal` test |
| 48 | `/progress/weight/new` | Converts to kg. Duplicate timestamp rejected. No health write. | Unit tests |
| 49 | `/progress/measurements` | Optional fields. | Not device-tested |
| 50 | `/progress/photos` | No picker and no upload in this run. Delete path exists. | Partial |
| 51 | `/progress/activity` | Missing source, not zeros. | Not device-tested |
| 52 | `/recovery/check-in` | Saved. Does not change the plan. | Not device-tested |
| 53 | `/settings/health/apple` | HealthKit adapter linked; connect only after a verified read. | Device proof pending |
| 54 | `/settings/health/samsung` | Health Connect and direct SDK both described as unavailable. | Blocked |
| 55 | `/settings/health/permissions` | Preferences are not OS grants. | Not device-tested |
| 56 | `/settings/health/sync` | Retry stores the error. No fake samples. | Not device-tested |
| 57 | `/settings/reminders` (settings, all on by default) and `/notifications` (bell inbox) | Local `expo-notifications` schedules meal/workout/health + diet follow-up nudges; reschedules on launch. Remote APNs/FCM blocked until store push credentials. | Partial (local only) |
| 58 | `/coach/proposal/[id]` | Apply writes a new plan version. 7-day stale proposals cannot apply. | Not device-tested |
| 59 | `/billing/subscribe` | No price and no purchase. | Blocked on store setup |
| 60 | `/settings/privacy` | Local export and delete. | Not device-tested |
| 61 | `/progress/weekly` | Coverage from logs. Sleep and steps null. | `buildWeeklyInsight` test |
| — | `/legal` | Added. Terms and privacy summary. Parent of 01 and 60. | Not device-tested |

## Blockers

1. Physical iPhone Release install + Health connect proof still required for HealthKit acceptance.
2. USDA live search needs `USDA_FDC_API_KEY`; without it fixtures remain the offline fallback.
3. Remote push (APNs/FCM) blocked until store push credentials; local nudges only.
4. Exercise text is draft. Do not treat it as trainer-approved instruction.
5. Password hashing is salted SHA-256 for a single device, not a production KDF.

## Next

Device QA: Release install on a connected iPhone, smoke meal-plan / coach brief / proposal / notifications / Health connect. Apply Supabase `004_diet_plans.sql` when a project is configured.

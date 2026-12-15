# Complete screen route and state map — FORMIQ AI V4

**61 reference designs, not a production screen limit.** IDs are permanent design-reference IDs; routes are proposed native Expo Router paths. Production may add, split or merge screens, native dialogs and sheets as needed; maintain traceability in PLAN.md. Entry and exit IDs are expected navigation links, not a substitute for system Back, safe dismissal, or auth guards.

| ID | Screen / PNG | Native route | Entry IDs | Forward / return IDs | Acceptance criteria | Required states |
|---|---|---|---|---|---|---|
| 01 | [Welcome](../screens/01-welcome.png) | `/(auth)/welcome` | App launch, signed-out entry | 02, 21, 22 | Welcome, start or sign in; legal links, session restore, accessible media. | loading, authenticated redirect, offline |
| 02 | [Choose your goal](../screens/02-goal.png) | `/onboarding/goal` | 01, 03, 20 | 03, 20 | Choose goal; persist draft, edit later, no punitive framing. | no selection, saved draft |
| 03 | [Personal details](../screens/03-profile-setup.png) | `/onboarding/profile` | 02, 20 | 25, 02 | Validate adult eligibility and units; optional fields; preserve draft. | invalid, optional skipped, keyboard |
| 04 | [Personalized plan](../screens/04-plan.png) | `/onboarding/plan` | 28, 27, 03, 58 | 05, 25, 47 | Preview editable plan and rationale; confirm before activation. | generating, failed, stale, edit, confirmed |
| 05 | [Today dashboard](../screens/05-today.png) | `/(tabs)/today` | 04, 06, 12, 16, 18 | 29, 09, 12, 17, 19, 20, 51, 52, 61 | Actual daily summaries; source freshness; quick log; resume workout. | empty, offline, stale, no wearable, active session |
| 06 | [Training plan](../screens/06-train.png) | `/(tabs)/train` | 05, 12, 16, 18 | 29, 30, 07, 35 | Calendar, plan version, workout preview, start and reschedule. | no plan, rest day, offline, missed session |
| 07 | [Exercise library](../screens/07-library.png) | `/exercise/library` | 06, 29, 30, 09 | 08, 31, 32 | Search, filter, equipment and saved exercises; licensed video metadata. | loading, no results, cached, unavailable media |
| 08 | [Exercise instructions](../screens/08-exercise.png) | `/exercise/[id]` | 07, 29, 09, 32 | 09, 32, 38 | Video, captions, instructions, alternatives; correct exercise and safe guidance. | video error, offline, unsupported form mode |
| 09 | [Active workout](../screens/09-active-workout.png) | `/workout/active/[id]` | 05, 06, 29, 34 | 33, 34, 32, 38, 10, 11 | Save sets locally, resume, timer, finish; never lose logs. | paused, interrupted, offline, exit confirmation |
| 10 | [Live camera form coach](../screens/10-form-coach.png) | `/workout/form/live` | 38, 09 | 09, 38, 11 | Opt-in local camera, supported movements only, confidence-gated cues, manual edit. | permission denied, poor view, unsupported, paused |
| 11 | [Workout summary](../screens/11-summary.png) | `/workout/summary/[id]` | 09, 10 | 35, 36, 05, 16 | Save confirmed session; totals, effort, optional owned write-back. | saving, saved, sync pending, retry |
| 12 | [Nutrition dashboard](../screens/12-nutrition.png) | `/(tabs)/fuel` | 05, 06, 16, 18 | 13, 39, 40, 43, 15, 46, 47 | Confirmed calories/macros, meal diary, food entry, water and goals. | empty, offline, incomplete logging, hidden targets |
| 13 | [AI meal camera](../screens/13-meal-scan.png) | `/nutrition/scan` | 12, 39 | 14, 39, 12 | Capture/retake or choose photo; manual alternative; consent before upload. | permission denied, upload failed, processing |
| 14 | [Food scan review](../screens/14-meal-review.png) | `/nutrition/scan/review` | 13 | 41, 39, 42, 43 | Edit ingredients and serving sizes, calculate deterministically, confirm log. | uncertain, no match, edit, duplicate submit |
| 15 | [Meal planner](../screens/15-meal-plan.png) | `/nutrition/meal-plan` | 12, 18 | 44, 45, 43, 58 | Plan recipes and substitutions, allergy exclusions, quantities; explicit approval. | empty, generating, error, unavailable ingredients |
| 16 | [Progress dashboard](../screens/16-progress.png) | `/(tabs)/progress` | 05, 06, 12, 18 | 48, 49, 50, 51, 35, 37, 61 | Weight and strength trends; measured vs estimated; charts and history. | no data, single sample, hidden metrics, offline |
| 17 | [Recovery and sleep](../screens/17-recovery.png) | `/recovery` | 05, 16, 51, 61 | 52, 19, 58 | Sleep and recovery with coverage, baseline and subjective check-in; no medical claims. | no data, partial, stale, subjective only |
| 18 | [AI coach](../screens/18-coach.png) | `/(tabs)/coach` | 05, 06, 12, 16, 61 | 58, 29, 15, 59 | Stream permitted context; explain, propose and confirm changes; safe fallback. | loading, canceled, unavailable, quota, unsafe request |
| 19 | [Health connections](../screens/19-connections.png) | `/settings/health` | 05, 17, 20, 28 | 53, 54, 55, 56 | Platform-appropriate providers, per-type controls and source freshness. | not installed, denied, partial, stale, disconnected |
| 20 | [Profile and privacy](../screens/20-settings.png) | `/settings` | 05, 06, 12, 16, 18 | 19, 57, 59, 60, 02 | Profile, settings, units, appearance, legal, logout and account actions. | saving, reauth, offline, deletion pending |
| 21 | [Sign in](../screens/21-sign-in.png) | `/(auth)/sign-in` | 01, 20 | 22, 24, 05 | Validate credentials; OAuth cancellation; secure sessions. | invalid credentials, OAuth canceled, offline |
| 22 | [Create account](../screens/22-sign-up.png) | `/(auth)/sign-up` | 01, 21 | 23, 21, 02 | Consent, duplicate account, weak password and OAuth parity. | invalid, duplicate, consent missing |
| 23 | [Verify email](../screens/23-verify-email.png) | `/(auth)/verify` | 22, 24 | 02, 21, 24 | Code expiry, resend throttling, paste and autofill. | expired, invalid, resend cooldown |
| 24 | [Reset password](../screens/24-reset-password.png) | `/(auth)/reset` | 21 | 21, 23 | Non-enumerating response, expiring links, new password validation. | sent, expired link, invalid password |
| 25 | [Training preferences](../screens/25-training-preferences.png) | `/onboarding/training` | 03 | 26, 03 | Editable equipment, schedule, experience and duration. | no equipment, invalid schedule, saved draft |
| 26 | [Training constraints](../screens/26-constraints.png) | `/onboarding/constraints` | 25 | 27, 25 | Optional, editable restrictions; no diagnosis or medical clearance claims. | skipped, edited, safety redirection |
| 27 | [Food preferences](../screens/27-diet-preferences.png) | `/onboarding/nutrition` | 26 | 28, 26 | Allergen exclusions deterministic; optional fields; locale-aware food choices. | allergy conflict, skipped, invalid |
| 28 | [Connect your device](../screens/28-permissions.png) | `/onboarding/permissions` | 27, 19 | 04, 19, 27 | Separate OS prompts; denied paths work; never require broad access. | denied, unsupported, partial grants |
| 29 | [Workout details](../screens/29-workout-detail.png) | `/workout/template/[id]` | 06, 05 | 09, 30, 08, 06 | Preview full routine, equipment, warm-up and start/resume. | loading, missing template, active session |
| 30 | [Workout builder](../screens/30-workout-builder.png) | `/workout/builder` | 06, 29 | 07, 29, 06 | Drag/reorder, add/remove, validate sets/reps, save template. | empty, validation, unsaved changes |
| 31 | [Exercise filters](../screens/31-exercise-filters.png) | `/exercise/filters` | 07 | 07 | Combine filters, reset, empty results and accessible selection. | no matches, reset, applied |
| 32 | [Swap exercise](../screens/32-swap-exercise.png) | `/workout/swap` | 09, 08 | 09, 08 | Preserve completed sets and previous exercise history. | no alternatives, completed set conflict |
| 33 | [Edit set](../screens/33-edit-set.png) | `/workout/set/edit` | 09 | 09, 34 | Numeric validation, unit conversion, undo, offline persistence. | invalid, undo, offline |
| 34 | [Rest timer](../screens/34-rest-timer.png) | `/workout/rest` | 09 | 09, 11 | Persist deadline; foreground/background reconciliation; haptic settings. | paused, expired, interrupted |
| 35 | [Workout history](../screens/35-workout-history.png) | `/workout/history` | 06, 16 | 36, 06, 16 | Paginated history; local-date grouping; deleted-session handling. | empty, loading, offline |
| 36 | [Session detail](../screens/36-session-detail.png) | `/workout/history/[id]` | 35, 11 | 35, 37, 56 | Immutable historical snapshot; edit/delete and write-back reconciliation. | deleted, editing, sync pending |
| 37 | [Personal records](../screens/37-personal-records.png) | `/workout/records` | 16, 35 | 16, 35 | Compare exercise, rep scheme and unit; no inflated records. | no comparable lifts, filtered, offline |
| 38 | [Camera setup](../screens/38-form-setup.png) | `/workout/form/setup` | 10, 09 | 10, 09 | Permission denial, unsupported movement, low confidence and no recording default. | denied, poor positioning, unsupported |
| 39 | [Search food](../screens/39-food-search.png) | `/nutrition/search` | 12, 14 | 41, 40, 42, 12 | Debounced search, source provenance, offline cache and no results. | no results, offline, loading |
| 40 | [Barcode scanner](../screens/40-barcode-scan.png) | `/nutrition/barcode` | 12, 39 | 41, 42, 39 | Camera access, invalid barcode, no match and manual entry fallback. | no match, denied, invalid code |
| 41 | [Food serving](../screens/41-food-serving.png) | `/nutrition/food/[id]` | 39, 40 | 43, 39, 14 | Recalculate nutrients on unit change; confirmed entry only. | invalid amount, unit change, save retry |
| 42 | [Create custom food](../screens/42-manual-food.png) | `/nutrition/custom-food` | 39, 40 | 41, 43, 39 | Validate nonnegative values, serving basis, edit and save. | invalid nutrients, duplicate, offline |
| 43 | [Meal diary](../screens/43-meal-diary.png) | `/nutrition/diary` | 12 | 41, 39, 12, 46 | Edit, duplicate or remove diary entry; totals update atomically. | empty, delete confirmation, pending sync |
| 44 | [Recipe details](../screens/44-recipe-detail.png) | `/nutrition/recipes/[id]` | 15 | 45, 15, 43 | Scale recipe servings, allergen display and saved recipe. | allergen conflict, scaling, unavailable |
| 45 | [Grocery list](../screens/45-grocery-list.png) | `/nutrition/groceries` | 15, 44 | 15, 44 | Consolidate ingredients, toggle checked, share and regenerate. | empty, share canceled, regenerate |
| 46 | [Water tracker](../screens/46-water-tracker.png) | `/nutrition/water` | 12, 43 | 12, 43 | Undo entries; unit preference; no universal water prescription. | undo, invalid amount, offline |
| 47 | [Nutrition goals](../screens/47-nutrition-goals.png) | `/nutrition/goals` | 12, 18 | 12, 18, 58 | Validate plausible bounds, optional hiding of calorie targets; explicit confirmation. | invalid goal, hidden targets, confirm |
| 48 | [Log weight](../screens/48-weight-log.png) | `/progress/weight/new` | 16 | 16, 56 | Unit conversion, duplicate timestamp, optional health write-back. | duplicate, invalid, write pending |
| 49 | [Body measurements](../screens/49-measurements.png) | `/progress/measurements` | 16 | 16 | Manual entry, consistent units, skip optional fields. | invalid, skipped, edit |
| 50 | [Progress photos](../screens/50-progress-photos.png) | `/progress/photos` | 16 | 16, 60 | Explicit upload consent; signed URLs; deletion; no inferred body fat. | denied, upload retry, delete confirmation |
| 51 | [Daily activity](../screens/51-activity.png) | `/progress/activity` | 05, 19 | 19, 56, 05, 61 | Source and freshness labels, deduped daily totals, missing data. | no sources, partial, stale |
| 52 | [Recovery check-in](../screens/52-recovery-check-in.png) | `/recovery/check-in` | 17, 05 | 17, 58, 05 | Optional check-in; no medical clearance; propose, do not auto-apply. | skipped, incomplete, save retry |
| 53 | [Apple Health setup](../screens/53-apple-health.png) | `/settings/health/apple` | 19, 28 | 55, 56, 19 | Request granular read/write; show unknown read access, not fabricated grant. | not available, limited history, unknown read access |
| 54 | [Samsung Health setup](../screens/54-samsung-health.png) | `/settings/health/samsung` | 19, 28 | 55, 56, 19 | Android version checks, install/update, permissions and Samsung handoff. | unavailable, install/update, sync disabled |
| 55 | [Health data controls](../screens/55-health-data-controls.png) | `/settings/health/permissions` | 19, 53, 54 | 53, 54, 56, 19 | Separate feature preferences vs native grants; revoke path; no consent bypass. | partial, revoked, unknown iOS read, denied |
| 56 | [Sync status](../screens/56-sync-status.png) | `/settings/health/sync` | 19, 54 | 19, 55 | Retry idempotently; source provenance; partial failures and offline state. | syncing, partial, offline, token expired |
| 57 | [Notifications](../screens/57-notifications.png) | `/settings/notifications` | 20 | 20 | Permission denial, time zones, quiet hours and scheduling. | denied, quiet hours, saving |
| 58 | [AI plan review](../screens/58-ai-plan-review.png) | `/coach/proposal/[id]` | 18, 52 | 18, 06, 15, 17 | Versioned proposal, explicit apply, stale proposal and rejection. | stale, conflict, rejected, applied |
| 59 | [FORMIQ Plus](../screens/59-subscription.png) | `/billing/subscribe` | 20, 18 | 20, 18 | Store-local price, renewal disclosure, restore, cancel and pending purchase. | pending, canceled, restored, expired |
| 60 | [Privacy & data](../screens/60-privacy-data.png) | `/settings/privacy` | 20, 55 | 20, 55, 21 | Export, revoke, scoped deletion, account deletion confirmation and status. | export pending, delete pending, reauthentication |
| 61 | [Weekly insights](../screens/61-weekly-insights.png) | `/progress/weekly` | 05, 16, 17, 18, 51 | 16, 17, 18, 35, 58 | Compare completed workouts to plan, confirmed meal logging and available recovery; show date range, coverage and sources; actionable proposal needs confirmation. | loading, no prior week, partial data, offline cached, stale, hidden metrics, proposed change |

## Mandatory state variants and native sheets (not counted as additional standalone reference PNGs)

| Surface | States and secondary actions to implement |
|---|---|
| Global | Skeleton/loading, empty, error/retry, offline banner, session expiration, no network, maintenance, accessibility and reduced transparency. Preserve unsaved input. |
| Auth | Invalid email/code/password, duplicate account, password reset link expired, OAuth canceled, recovery confirmation, logout confirmation, reauthentication. |
| Onboarding | Age eligibility, measurement units, skip/revisit optional info, plan generation pending/failure, consent version, goal change. |
| Workouts | Warmup instructions, set type/RPE/RIR selection, pause/resume, exit/finish confirmation, empty history, add exercise, reorder, delete session, timer notification, interrupted or crashed workout recovery. |
| Camera | Native permission prompts, denied camera, unsupported exercise, no visible joints, uncertain tracking, manual fallback, video unavailable. |
| Nutrition | Food search no results, barcode not found, upload/scan pending or failed, serving unit sheet, duplicate/edit/delete meal, allergy warning, recipe instructions and substitutions, calendar/date picker, voice entry confirmation. |
| Progress | No weigh-ins, no photos, photo upload progress/retry, measurement units, activity date selector, weekly insight detail, insufficient recovery data. |
| Health | System HealthKit authorization, Health Connect install/update/permission screens, no wearable, partial sync, revoked permission, source selection, stale data, retry, duplicate reconciliation and disconnect confirmation. Never display sample status as live. |
| AI coach | Streaming/loading, unavailable provider, cancel, retry, safe redirection, clear history, memory consent, proposal conflict, accept/reject, unsupported action. |
| Billing | Platform purchase sheet, pending, canceled, declined, restore, active subscription management, expiration, family/store eligibility and legal disclosures. |
| Account | Edit profile, change units, appearance, notification time picker, help/support, data export progress, photo and account deletion confirmations and completion status. |

## Navigation and implementation gates
- Five existing tabs: Today, Train, Fuel, Progress, Coach. Profile/settings via avatar. Auth and onboarding outside tabs. Preserve tab stacks and scroll positions.
- Build auth + onboarding + Today first, then workout logging including offline/resume, nutrition diary and camera draft review, progress and health adapters, then coach proposals and billing/privacy. Implement native integration proof of concept early.
- Each route must have a primary and back/dismiss path; test deep links, restoration and screen-reader order. Use native system dialogs for permissions and purchases; do not imitate them as custom authorization dialogs.
- Keep the 402 × 874 pt visual design as reference, not fixed runtime dimensions. Adapt to safe areas, large fonts, different screen ratios, keyboard and scrolling. Native Liquid Glass if supported; accessible opaque fallback. Test iOS and Android with real devices.
- All data mutations validate server-side and persist locally where appropriate. Health data access, sharing and write-back require type-specific authorization. Direct Samsung SDK remains approval-dependent. No assumption of universal wearable data availability.
- Screens are static visual references. Implement native controls, media, real APIs, health sync, AI, and accessibility; never embed screenshots as production UI.

## Additional production UI beyond 61
Add all routes and states necessary for real use, including account editing, legal/terms and support, plan generation and review, workout pause/resume, media playback, watch pairing status, health-source detail, offline conflicts, export/delete progress, purchase restore, accessibility and native permissions. Map each to parent reference IDs, route, entry/exit, acceptance, test status and reason in PLAN.md; preserve reference IDs even if implementation routes change. Never interpret 61 as a cap.

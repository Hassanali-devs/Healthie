# Health platform implementation contract — FORMIQ AI v4

## Architecture and launch decision

**iOS:** FORMIQ ← HealthKit ← Apple Health / Apple Watch and other authorized HealthKit sources. **Android:** FORMIQ ← Android Health Connect ← Samsung Health / Galaxy Watch and other authorized providers. Direct Samsung Health Data SDK is a separate feature-flagged integration, not a substitute for a working standard Android path. Samsung's partner process and signature registration are external dependencies. Support data that actually exists, not every device or metric. Never label unavailable or stale samples as real-time.

Use Expo development builds (not Expo Go), native Swift/Kotlin modules or tested maintained React Native bridges; implement config plugins for entitlements/manifests. Pin stable compatible versions after testing. Suggested minimum OS target iOS 17+ and Android 10+ subject to dependency compatibility; Liquid Glass on compatible iOS versions, fallback otherwise. Use a physical iPhone, Apple Watch where available, a Samsung Android phone with Samsung Health, Galaxy Watch where available, and a non-Samsung Android test phone. The UI screenshot is an iOS example with Android-only sources clearly labeled; Android shows Health Connect and Samsung setup instead of an Apple connect action.

## Metric-by-metric v1 scope

| Metric | Apple HealthKit | Android Health Connect / Samsung upstream | Direction |
|---|---|---|---|
| Steps, walking/running distance | Quantity types | StepsRecord, DistanceRecord | Read, aggregate by source/platform |
| Active energy | Active energy burned | ActiveCaloriesBurnedRecord | Read; device estimate; never count as consumed food |
| Exercise sessions | HKWorkout | ExerciseSessionRecord | Read; write FORMIQ-owned confirmed sessions when allowed |
| Sleep duration/stages | Sleep analysis category | SleepSessionRecord | Read; stages optional and not assumed |
| Heart rate, resting HR | Quantity types | HeartRateRecord, RestingHeartRateRecord | Read where available |
| HRV | HealthKit SDNN | HRV RMSSD where supported | Optional; distinct methods, no direct comparison |
| Body weight | Body mass | WeightRecord | Read; write explicit user-confirmed measurements |
| Body fat | Body fat percentage | BodyFatRecord | Optional read from actual device or explicit measured input; no camera-derived guess |
| Nutrition, hydration | Dietary energy/macros/water types | NutritionRecord, HydrationRecord | Optional user-confirmed write; read only if justified and available |
| Blood pressure, glucose, medical records | Not requested in v1 | Not requested in v1 | Outside fitness scope; no diagnosis |

Actual Samsung Health export types depend on Samsung version, device, region, Health Connect support, and user settings. Validate each type on target devices; unavailable is not zero. Live smartwatch heart rate requires a separately implemented and authorized watch session, not generic store sync. Do not claim continuous 24/7 tracking.

## Setup and sync lifecycle

1. Show benefit and exact data-type explanation before native permission request. Separate optional read and write choices; no mandatory health access for gym features. iOS add HealthKit capability, purpose strings and background entitlement only if justified; check availability. Read authorization cannot be definitively inferred from empty queries. Android check availability/update flow, request only needed permissions and declare manifest/Play Console permissions. Samsung: show instructions to enable Samsung Health ↔ Health Connect synchronization; open official app settings only through supported intents; let user return and check observed source data.
2. Model per-metric access separately: `unsupported | notRequested | requested | available | noData | revokedOrUnavailable | error`. `connected` means successful link with verified accessible data, not universal permission. Include last-success, last-attempt, observed origin, latest timestamp, and sync error. Show manual-only functionality on denial. Never infer HealthKit read denial solely from empty data.
3. Read incrementally: HealthKit anchored object queries with persisted per-type anchors, observer delivery when available; Health Connect changes tokens with expiration handling, page reads, deletion processing, and bounded historical fetch. Use aggregate APIs for supported totals; additional permissions for history/background only if justified. On app foreground, manual sync, and OS-permitted background callbacks. No promised exact polling interval. Handle token reset by scoped reconciliation and dedupe.
4. Normalize units/timezone, preserve source app/device, record external IDs and sampling interval. For steps/activity and sleep use supported platform deduplicated aggregates and source preference. For other overlaps use metric-specific source priority; never add all provider totals. If Samsung direct adapter is enabled, prefer one path per overlapping metric/source. Manual overrides stay distinct. Preserve device-source data lineage and deletion events. No copying imported data back to the source store or cross-platform writes from imports.
5. Write-back only confirmed app-owned workout, weight, or nutrition/hydration records with stable identifiers and user permission. Upsert by stable ID/version, handle edit/delete and retries, and never export AI draft estimates, fabricated energy burn, readiness scores or false measurements. User sees sync status; an export failure does not lose their local session.

## Shared adapter contract (TypeScript concept)

```ts
type HealthSource = 'healthkit' | 'health_connect' | 'samsung_direct';
type Sample = { provider: HealthSource; origin: string; externalId: string;
  metric: string; startAt: string; endAt: string; unit: string; value: number;
  quality: 'measured' | 'device_estimate' | 'manual'; version?: string };
interface HealthProvider {
  capabilities(): Promise<Capability[]>;
  requestPermissions(scopes: Scope[]): Promise<PermissionResult[]>;
  readChanges(metric: string, cursor?: string): Promise<ChangePage>;
  aggregate(metric: string, from: string, to: string): Promise<AggregateResult>;
  writeOwned(record: OwnedRecord): Promise<WriteResult>;
  deleteOwned(externalId: string): Promise<WriteResult>;
  openSettings(): Promise<void>;
}
```

Define referenced types in shared contracts. Local DB tables: provider_scopes, provider_cursors, imported_samples, daily_metric_aggregates, provider_write_outbox, local_sync_events. Unique key provider+origin+externalId; index metric/time; encrypted device storage where supported; protect DB and exclude sensitive local records from cloud/OS backups as applicable. No user-identifiable health payloads in crash/analytics logs. Use event-driven synchronization and idempotent retries.

## Privacy and AI boundary

Imported health data remains local by default. Compute locally derived trends and coverage using deterministic code. AI service defaults to manual logs explicitly allowed for coaching, not health-store imports. Local recommendations can adapt using available device signals without uploading them. Do not sync raw imported health data or derived sensitive context to a remote AI or server until platform terms and applicable law are reviewed for the exact data flow, necessary separate informed consent is obtained, and safeguards are implemented. Consent alone does not override platform terms. No health data for advertising, data brokerage, profiling or unrelated use. Do not store personal health data in iCloud. Provide a per-type toggle, clear local imported data option, disclosure of retained manual records, account deletion/export, and source management. Distinguish revoke from delete. Respect background permission revocation and stop related collection.

## Samsung direct SDK release gate

- Use current Samsung Health Data SDK (not legacy SDK); inspect supported data/operations and SDK license. Add native Kotlin adapter behind feature flag. Development mode for controlled device testing only.
- Register partner app using actual package name and release signing SHA-256; follow Samsung's partner process, including any applicable write-access code. Handle unsupported device, SDK not installed, signature mismatch, permission denied and partner not approved.
- No production rollout of direct path without approval and real-device read/write validation. Launch standard Health Connect path independently. Direct Galaxy Watch real-time sensor integration is a separate later project; do not claim it exists.

## Verification matrix

- iPhone authorization partial/none, missing types, read ambiguity, Apple Watch imported session, sleep overlaps, manual refresh, app reinstall, background delivery unavailable, write-back idempotence and edits/deletion.
- Samsung device Health Connect disabled/enabled, Samsung sync off/on, per-type permissions, source origin labels, Galaxy Watch history if available, no duplicate steps/workouts when both device and Samsung provide data, unavailable record types, history restrictions, revoked access, data change token expiration.
- Both: offline sync, timezone and DST, unit conversion, stale timestamps, invalid/outlier data, account signout, consent change, deletion, no PII/health data in logs, no fabricated values. Automated adapter fixtures plus actual device evidence; label blocked/not tested honestly. No success state from mocks in production.

## Official references (reviewed for planning 14 Dec 2026)
- Apple HealthKit: https://developer.apple.com/documentation/healthkit
- Apple authorization: https://developer.apple.com/documentation/HealthKit/authorizing-access-to-health-data
- Apple privacy: https://developer.apple.com/documentation/HealthKit/protecting-user-privacy
- Apple App Review: https://developer.apple.com/app-store/review/guidelines/
- Android Health Connect integration: https://developer.android.com/codelabs/health-connect
- Data types: https://developer.android.com/health-and-fitness/health-connect/data-types
- Aggregate: https://developer.android.com/health-and-fitness/health-connect/aggregate-data
- Samsung via Health Connect: https://developer.samsung.com/health/blog/en/accessing-samsung-health-data-through-health-connect
- Samsung direct SDK: https://developer.samsung.com/health/data/overview.html
- Samsung partner FAQ: https://developer.samsung.com/health/data/faq.html
- Samsung app creation: https://developer.samsung.com/health/data/process.html
- Expo native dev builds: https://docs.expo.dev/develop/development-builds/introduction/

## V4 verification and implementation clarifications — 14 Dec 2026
Official documentation checked for this handoff; no native code/device access or approval has been obtained. Recheck SDK releases, store policy and exact supported metric types before locking dependencies.

- HealthKit: permission request completion is not proof of read authorization. Respect limited historical access where the platform exposes it; do not infer denial from empty reads, and never synthesize data to fill missing history. Route users to system privacy settings for native access changes. Recheck access on foreground and handle protected-data availability and background callback constraints.
- Android: Health Connect is built into Android 14+; Android 13 and earlier require the supported separate app (availability also depends on Google Play services). The product's suggested Android 10+ minimum is not a claim that all devices support every feature. Check SDK status and feature availability before requesting permissions, keep manifest and Play Console declarations aligned, and support manual logs when unavailable.
- Health Connect incremental reads: use independent Changes tokens per record type, transact upsert/delete with cursor persistence, handle token expiry (unused tokens can expire in 30 days), and perform bounded reconciliation without silently losing records. Deletion events may provide ID only; keep a local ID-to-record index. Default historical access to other apps' data is restricted; request READ_HEALTH_DATA_HISTORY only if essential and supported. Background access requires feature check and separate permission; use foreground/manual sync as baseline. Aggregate API deduplication applies to activity and sleep, not universally to all metrics.
- Samsung Health: use Health Connect as the default Android route; direct Samsung Health Data SDK remains optional, Android-only, production partner-approved with correct package and release signing SHA-256. Developer mode is a testing mechanism, not a distribution workaround. No direct Samsung access claim on iOS. Validate actual Samsung exports and watch-derived availability per metric, device and region; do not infer source from phone brand.
- Keep health imports, cursor state, aggregates and device-derived weekly insights on-device by default. Do not expose generic cloud health-sync endpoints or upload via analytics, AI, backups, or crash reports. Remote coaching uses separately permitted manual logs; local rules can select workout adjustments using optional imported signals. Any expansion requires exact platform/legal review and separate consent. Revocation stops access; local deletion is a distinct action and must explain what is removed. Never delete third-party source records as part of clearing a local cache.
- UI route coverage: 19 connections, 28 permissions, 53 Apple Health, 54 Samsung Health, 55 data controls, 56 sync status, 60 privacy, 61 Weekly Insights; 05 Today, 16 Progress, 17 Recovery, 51 Activity and 52 check-in must display source, coverage and freshness as applicable. Platform-native permissions are not custom lookalike sheets. 61 reports only actual logged data and explicitly identifies gaps. Provide local manual alternative and retry; no mock connected state in production.
- Release evidence: device, OS, provider app/version, permission scopes, timestamp, observed origin, supported type, read/write result, duplication tests and consent/revoke result; redact data. Track not tested / blocked / passed separately. Optional watch apps require separate watchOS/Wear OS implementation and tests, not assumed from HealthKit/Health Connect imports.

### Additional verified official references
- https://developer.apple.com/documentation/healthkit/authorizing-access-to-health-data
- https://developer.apple.com/design/human-interface-guidelines/healthkit
- https://developer.android.com/health-and-fitness/health-connect/availability
- https://developer.android.com/health-and-fitness/health-connect/get-started
- https://developer.android.com/health-and-fitness/health-connect/migration/android-13-to-14
- https://developer.android.com/health-and-fitness/health-connect/sync-data
- https://developer.android.com/health-and-fitness/health-connect/aggregate-data
- https://developer.android.com/codelabs/health-connect
- https://developer.samsung.com/health/data/guide/app-verification.html
- https://developer.samsung.com/health/data/migration-guide/overview.html

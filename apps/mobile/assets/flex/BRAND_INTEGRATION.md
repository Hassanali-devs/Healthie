# FLEX brand integration (in-app)

Copied from `FLEX_Complete_Brand_Kit`. Runtime code lives in `apps/mobile/src/brand/`.

## Use in code

```ts
import {
  FLEX_IDENTITY,
  FlexLogo,
  FlexHeaderLogo,
  FlexWelcomeLogo,
  FlexAiLockup,
  FlexProLockup,
  FlexBrandLoader,
  BrandLaunchProvider,
  AchievementBadge,
  achievementAssets,
  achievementCatalog,
} from '@/src/brand';
```

System splash stays static (`splash-mark.png` on `#000000`). After it hides, `BrandLaunchProvider` plays `logo-reveal.json` once on native (skipped on web / Reduce Motion) as a non-blocking overlay. `BootScreen` uses `logo-pulse.json` only while the database/session is still loading.

| Need | Use | Where it is used |
|---|---|---|
| Colors / rules | `FLEX_IDENTITY` or `@flex/design-tokens` | Theme |
| Header logo | `<FlexHeaderLogo />` (horizontal-on-dark) | Top of the Home, Explore, Fuel and Analytic tabs (via `TabScreen`), Legal header, Settings footer with version |
| Welcome | `<FlexWelcomeLogo />` (stacked-on-dark) plus kit `welcomePortrait` / `welcomeTablet` frames | Welcome title card and opening beat (`src/ui/cinematic/Opening.tsx`) |
| Small mark | `<FlexMark />` (monogram-lime) | Onboarding first screen, not-found, boot error |
| Coach | `<FlexAiLockup />`, `<FlexAvatar />` | Top of the Coach tab (`<TabScreen brand="ai">`), coach message rows, plan proposal |
| Premium | `<FlexProLockup />` (never the purchase control) | Membership screen, Settings row |
| Launch | `<BrandLaunchProvider>` + `<FlexBrandLoader mode="reveal" />` | One-shot after system splash; does not block navigation |
| Loading | `<FlexBrandLoader mode="pulse" />` | Boot screen only while real work is pending |
| Achievement tile | `<AchievementBadge id="first-spark" unlocked />` | Achievements, challenges, streak card |

Every logo PNG carries its own clear space, so `height` is the height of the file, not of the artwork. Pass `flush` to line the artwork up with text on the leading edge. Aspect ratios in `Logo.tsx` are measured from the PNGs.

## Native config

Merged into `app.json`: iOS icon, Android adaptive layers, splash mark on `#000000`, notification color `#C7FF32`, slug and URL scheme `flex`, iOS bundle ID and Android package `com.flex.local`.

The identifier was `com.formiq.local` before the rename. iOS and Android treat a new identifier as a different app, so a build with the old identifier is not upgraded in place: it stays installed beside the new one and its on-device data is not carried over. Remove the old build from test devices by hand.

The Android notification icon is `app-icons/android/notification-96.png`: the kit's monochrome silhouette scaled to a white alpha mask, because Android draws status-bar icons from alpha only and the opaque `legacy-96.png` would show as a white square.

`ios/` and `android/` are generated. After changing `app.json`, run `npx expo prebuild` rather than editing them.

## Not for runtime bundling

Reference docs under `docs/`, `asset-manifest.json`, and kit READMEs are for engineers. Do not require overview boards or contact sheets in screens.

## Names after the rename

The workspace packages are `@flex/*`. Local storage uses `flex.db` and the session key `flex.user` only.

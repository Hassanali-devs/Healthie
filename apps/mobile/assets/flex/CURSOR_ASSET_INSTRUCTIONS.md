# FLEX brand integration instructions

Use these assets as the single source of truth for FLEX identity, replacing old FORMIQ/VYLO branding without changing functionality. The app screenshot is the current palette source. Copy this folder to `assets/flex/` (or adjust paths to match your repository). Preserve user-approved application flows; do not resurrect the older indigo theme.

## Brand rules
- Primary lime `#C7FF32`, black `#000000`, cards `#1A1A1A`, white text. Dark-on-lime controls use black text. Use dark green `#365600` for logo on light backgrounds; don't use bright lime text on white.
- Use horizontal-on-dark in headers, stacked-on-dark for welcome, monogram-lime for small branding; don't stretch, rotate or add outlines/glows. Wordmark geometry is traced from the approved generated logo; all variants reuse it. Keep 10% clear space, preserve aspect ratio and avoid arbitrary recoloring.
- Use FLEX AI avatar and lockup for coach, FLEX PRO for premium. PRO branding is not a purchase button by itself.
- Use platform typography and native UI. The UI screenshot is not a background to embed.

## Native assets
- `app-icons/ios/flex-default.png` is an opaque 1024x1024 square, no baked rounded corners. The alternate light/dark/grayscale tinted artwork is supplied as reference. For modern Apple layered effects, import `icon-composer/foreground.svg` and set the background to #1A1A1A in Xcode Icon Composer; configure and preview default/dark/clear/tinted appearances. Export the actual .icon project using Xcode; this kit does not contain an Xcode-generated .icon. Avoid applying manual rounded masks.
- Android adaptive PNGs share a 1080x1080 canvas mapped to 108dp. The 530px-wide mark fits within the central 66dp circular safe area. Provide foreground, opaque background and monochrome silhouette. Use the store icon for Play listing and legacy icons only if needed.
- Watch assets are source artwork, not compiled watch app targets. Configure watchOS/Wear OS separately if these companion apps are built.
- Merge the example Expo config rather than overwrite app.json. Preserve bundle IDs, plugins and environment configuration. Install compatible `expo-splash-screen`, `lottie-react-native` and `react-native-svg` only as needed using Expo's SDK-compatible installer. Rebuild native apps and test real release/development builds, not just Expo Go.
- Keep native splash static and short, respecting OS rules. Full portrait/tablet welcome designs are in-app artwork previews, not system launch screen bitmaps. Render layout natively. Use `splash-mark.png` in the system splash.
- Use `logo-reveal.json` once on in-app launch only if it does not delay navigation; `logo-pulse.json` loops only while waiting for actual work. Respect Reduce Motion using the supplied React Native example. Do not use an artificial loading delay. Lottie files were structurally generated; confirm playback with target runtime on physical devices. GIFs are visual previews only.

## Acceptance checks
- Verify icon appearance with system masks, dark mode, monochrome themed icons and Apple appearance variants. Test all densities and screen sizes.
- Check native splash centering and transitions; verify no white flash.
- Check transparent edges on black, lime and white backgrounds, and contrast/accessibility.
- Keep original source art for reference, not as embedded app assets. No production athlete photography or exercise-video library is included in this brand and gamification kit.
- FLEX is an existing name in fitness. This artwork is not evidence of trademark clearance; obtain clearance before public release.

## Official implementation references (reviewed December 15, 2026)
- https://developer.apple.com/design/human-interface-guidelines/app-icons
- https://developer.apple.com/documentation/xcode/creating-your-app-icon-using-icon-composer
- https://developer.android.com/develop/ui/compose/system/icon_design_adaptive
- https://developer.android.com/develop/ui/views/launch/splash-screen/
- https://docs.expo.dev/develop/user-interface/splash-screen-and-app-icon/

## V2 — cinematic achievement expansion (required)
Preserve all existing FLEX logo, icon, splash, AI/PRO, palette and animation files exactly. Do not redraw logos or copy logos from concept boards. Read `docs/GAMIFICATION_IMPLEMENTATION.md`, `docs/ACHIEVEMENT_USAGE_MAP.md`, `gamification/achievement-catalog.json`, `gamification/challenge-catalog.json`, and `gamification/milestone-catalog.json`. Each achievement has its own PNG in `gamification/achievements/unlocked/` and `locked/`. Use the static asset registry, implement actual unlock rules, and create necessary native routes and states; the 61 screen references do not constrain production. Use `ASSET_GALLERY.html` for browsing and `asset-manifest.json` for exact paths. Never use contact sheets as runtime assets. All original artwork is retained. Only achievement artwork uses cinematic metallic shading; the standard UI and original brand remain unchanged.

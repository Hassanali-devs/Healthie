# FORMIQ AI V4 — consolidated Cursor handoff

This is the sole current master package. All 60 approved original PNGs and editable HTML references are preserved; screen 61 (Weekly Insights) is new. All are individual portrait references at 1206 × 2622 px (402 × 874 logical points). **61 is not a production screen cap.** Cursor must add every route, dialog, sheet, loading/empty/error/permission state and platform-specific screen needed for a complete app. Preserve the reference IDs and document mappings in PLAN.md.

## Start here
1. Extract the entire ZIP. Open UI_REFERENCE.html locally for the complete searchable 01–61 gallery. design/ALL_61_SCREENS.jpg shows every screen together; individual PNGs are the authoritative visual references.
2. Copy this folder into your repo as design-reference/ (or retain FORMIQ_AI_V4 and adjust paths). Read CURSOR_MASTER_PROMPT.md, docs/SCREEN_ROUTE_AND_STATE_MAP.md, docs/HEALTH_INTEGRATION.md, docs/PRODUCT_AND_RELEASE_PLAN.md, design/screen-manifest.json and design/design-tokens.json.
3. Paste START_CURSOR.txt into Cursor Agent at the repository root. Implement tested vertical slices, using the reference images and editable layouts as design guidance, not runtime UI.

## Package contents
- screens/ — 61 PNGs with stable IDs 01–61.
- design/ — 61 editable HTML layouts, shared CSS, complete JSON manifest, design tokens, original 12 overview boards plus ALL_61_SCREENS.jpg.
- assets/ — reusable photorealistic concept images.
- docs/ — full route/state map with all IDs, entry/exit, acceptance and states; current health integration contract; product/release plan; render and package audit.
- CURSOR_MASTER_PROMPT.md — full engineering prompt and all 61 IDs.
- START_CURSOR.txt — kickoff instruction.

The visual direction is the approved light-first indigo/porcelain, native glass controls, realistic photography and portrait proportions. Actual native Apple HealthKit and Android Health Connect/Samsung Health functionality requires implementation and real-device testing. Direct Samsung Health SDK distribution requires partner approval. All sample statistics are fictional. AI-generated media are concept assets; exercise videos require rights and trainer review. No production code or native integration has been completed by this package.

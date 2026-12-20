# FLEX

Adult fitness log for iPhone and Android: training, food, recovery, Snap vision, and a coach that remembers you. The visual reference is `design-reference/` (61 portrait screens). The running app is native React Native, not those screenshots.

Working name only. It is not a cleared trademark and it is not a medical device.

## Run

```bash
pnpm install
cp .env.example .env
# Set ANTHROPIC_API_KEY or OPENAI_API_KEY for Snap + coach.
# On a physical phone, set EXPO_PUBLIC_API_URL in apps/mobile/.env to your Mac LAN IP.
pnpm test
pnpm typecheck
pnpm dev:api
pnpm dev:mobile
```

Snap needs a **development build** (not Expo Go alone after adding `expo-camera`):

```bash
cd apps/mobile && pnpm exec expo run:ios
# or
pnpm exec expo run:android
```

## Snap

Universal capture is the product centerpiece:

- Branded in-app camera (`/snap`) with barcode readout
- `/v1/snap/analyze` identifies meals, drinks, packaged products, labels, menus, shelves
- Profile-aware coach verdict + remark; allergen/condition safety in `@flex/fitness-engine`
- Auto-log confident meals with Undo; shopping/menu snaps stay verdict-only until confirmed
- Photos saved to on-device Snap media (`/snaps`); coach memory + thread updated
- Accuracy eval harness: `node --env-file=.env apps/api/eval/run.mjs`

Hosted API: `https://flex-api-one.vercel.app` (redeploy with `pnpm --filter @flex/api run bundle:vercel && vercel deploy --prod --archive=tgz`). Point `EXPO_PUBLIC_API_URL` at that HTTPS URL for use off your home Wi‑Fi.

## What works on device

- Local account, adult check, and a verification code shown on device because email delivery is not configured
- Onboarding that saves a confirmed weekly plan
- Workout logging in SQLite, including sets kept if you leave the screen
- Food search on labeled approximate fixtures, servings, diary totals, water, and custom foods
- Snap vision (when API keys + API URL are configured), auto-log, coach remarks, Snap gallery
- Weight, measurements, weekly coverage from real logs, and check-ins
- A coach that talks like a person (Claude, once you allow it), knows your plan and logs, can search the web on the server, logs things and sets reminders from the chat, and changes your plan only after you review and apply it

## What is not done

- USDA live search and store billing
- Native HealthKit, Health Connect, and Samsung Health reads or writes
- Licensed exercise video and trainer review

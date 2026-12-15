# FORMIQ

Adult fitness log for iPhone and Android: training, food, recovery, and an on-device coach. The visual reference is `design-reference/` (61 portrait screens). The running app is native React Native, not those screenshots.

Working name only. It is not a cleared trademark and it is not a medical device.

## Run

```bash
pnpm install
cp .env.example .env
pnpm --filter @formiq/mobile exec expo install expo-sqlite expo-secure-store expo-crypto react-native-svg
pnpm test
pnpm typecheck
pnpm dev:mobile
pnpm --filter @formiq/mobile web
pnpm dev:api
```

The phone app uses Expo SDK 58. HealthKit and Health Connect need a development build later; they are not in this slice, and the app does not pretend they are connected.

## What works on device

- Local account, adult check, and a verification code shown on device because email delivery is not configured
- Onboarding that saves a confirmed weekly plan
- Workout logging in SQLite, including sets kept if you leave the screen
- Food search on labeled approximate fixtures, servings, diary totals, water, and custom foods
- Weight, measurements, weekly coverage from real logs, and check-ins
- Coach replies and plan proposals that do nothing until you apply them

## What is not done

- Hosted Supabase, USDA, store billing, push scheduling, and a vision model
- Native HealthKit, Health Connect, and Samsung Health reads or writes
- Licensed exercise video and trainer review
- Camera barcode scanning and meal-photo analysis

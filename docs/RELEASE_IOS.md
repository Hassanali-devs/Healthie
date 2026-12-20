# Releasing FLEX on iOS

## What blocks a release today

- The only Apple team on the development Mac is a free **Personal Team**. Apple doesn't let those use TestFlight or the App Store; they can only install on your own devices, and the install stops opening after 7 days.
- The bundle id `com.flex.local` is a placeholder. The App Store id is permanent, so choose it once.
- There is no App Store Connect record for the app yet.

## One-time setup

1. **Join the Apple Developer Program** at developer.apple.com/programs/enroll: US$99 a year, shown in local currency at checkout. You need an Apple Account with two-factor authentication, and your legal name becomes the seller name on the App Store.
2. **Sign in to Xcode** with that account (Xcode → Settings → Accounts) and note the Team ID.
3. **Pick the bundle id**, for example `com.yourname.flex`. Set it as `expo.ios.bundleIdentifier` in `apps/mobile/app.json`, then regenerate the native project: `npx expo prebuild --platform ios`, then `cd ios && pod install`.
4. **Create the app** in App Store Connect → Apps → New App, with that bundle id. "FLEX" alone is almost certainly taken, so use something like "FLEX: AI Fitness Coach".
5. **Back-end checks before launch:**
   - Apply `supabase/migrations/004_diet_plans.sql` and `005_delete_account.sql` to the production database. 004 adds diet-plan sync. 005 makes in-app account deletion work, which App Review checks (guideline 5.1.1(v)).
   - Set `ALLOW_ANON_SNAP=0` on the Vercel production project once every account signs in through Supabase, so only signed-in people reach the paid AI routes.
   - Set monthly spend limits in the Anthropic and OpenAI consoles.
   - Publish the privacy policy at a public URL. App Store Connect asks for one.

## Build and upload

Each upload needs a higher build number (`expo.ios.buildNumber`, or `CURRENT_PROJECT_VERSION` in Xcode).

The easiest route is Xcode: open `apps/mobile/ios/FLEX.xcworkspace`, choose *Any iOS Device*, run Product → Archive, then Distribute App → App Store Connect.

The same from the command line, with your Team ID:

```sh
cd apps/mobile/ios && pod install
xcodebuild -workspace FLEX.xcworkspace -scheme FLEX -configuration Release \
  -destination 'generic/platform=iOS' -archivePath build/FLEX.xcarchive \
  -allowProvisioningUpdates DEVELOPMENT_TEAM=YOUR_TEAM_ID archive
xcodebuild -exportArchive -archivePath build/FLEX.xcarchive \
  -exportOptionsPlist ExportOptions.plist -exportPath build/export -allowProvisioningUpdates
```

`ExportOptions.plist` sets `method` to `app-store-connect`, `destination` to `upload`, `signingStyle` to `automatic` and `teamID` to your Team ID. An unsigned Release build for a real iPhone has been checked; signing and upload can only run once the paid team exists.

The build then appears in TestFlight. Attach it to a version and submit it for review.

## App Store Connect answers (draft: check before submitting)

- **Encryption:** `ITSAppUsesNonExemptEncryption` is `false`, so there are no export forms.
- **App Privacy.** Nothing is used for tracking, and there are no analytics or ads. Data that leaves the phone, all linked to the account and used for app functionality:
  - Contact info: email address (cloud account).
  - Health & fitness: profile, plan and diet plan (cloud sync); body and health numbers the person types; and last night's sleep hours, sent to the coach's AI.
  - User content: coach messages (Anthropic, or OpenAI as a fallback), voice notes (OpenAI, to write them out), and Snap photos (the AI vision provider).
  - Identifiers: user ID.
  - Location and other Apple Health data stay on the phone.
- **Age rating:** the app is for adults (18+ gate at signup), and the coach talks about health and fitness.
- **Notes for the reviewer:**
  - A demo account and password.
  - The coach is an AI, and it asks permission before anything is sent.
  - Apple Health is read-only, for Progress and Activity.
  - Background location is used only to keep tracking a run that's in progress.
  - FLEX is a wellness app, not a medical one; it never gives medicine doses.

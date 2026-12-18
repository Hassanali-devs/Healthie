# Privacy notes for this build

FLEX stores the account, profile, workouts, meals, water, weights, measurements, check-ins, coach messages, coach memory, and Snap captures in a SQLite file on the device.

## Snap photos and AI vision

Snap is an optional feature. After you consent in-app:

- Photos you capture or pick for Snap are sent to the FLEX API and an AI vision provider (Anthropic and/or OpenAI, depending on server configuration) to identify meals, packaged products, nutrition labels, menus, and grocery shelves.
- The API may also look up barcodes via Open Food Facts.
- Analysis results, coach remarks, and a copy of the photo are stored on the device in the Snaps gallery.
- Snap results can be written into the coach thread and coach memory so the coach can remember what you photographed.
- You can revoke Snap consent in Settings → Snap preferences. Export and account delete remove Snap rows; photo files on device are deleted with the account.

Progress photos remain local-only and are separate from Snap. They are not sent for vision analysis.

## Health data

When you connect Apple Health or Health Connect, FLEX stores daily aggregates (and provenance) in on-device SQLite for Progress, Activity, and Weekly insights. Raw samples are not uploaded to the coach API — the API rejects a coach request that includes an `importedHealth` field. You can clear imported health data in Settings → Privacy without deleting manual glucose, BP, or sleep logs. Analytics and ads are not wired.

## Export and delete

Export shares a JSON document of local logs (including Snap metadata, not binary photo files) through the system share sheet. Delete removes that device account and Snap photo files.

## Wellness scope

The app is a wellness log for adults. It does not diagnose conditions or prescribe diets. Energy estimates are refused for minors and for pregnancy, breastfeeding, eating-disorder risk, or a flagged need for clinical care. Coach and Snap remarks are guidance only — never medication dosing advice.

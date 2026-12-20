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

## Coach chat and AI

The coach asks once, in the chat, before anything leaves the phone. The panel says the coach is an AI and who gets what. Until the person taps Allow, and whenever they switch it off again (tap the coach's name, then AI answers), the phone answers by itself and sends nothing.

With permission, each message goes to the FLEX API together with:

- the last 30 messages of the chat;
- the coach's notes on the person, written on the phone from local logs: name, sex, age, height, goal and timeline, experience, equipment, limitations, conditions they picked, medication names, allergens and diet pattern; the training plan, workouts, lifts and runs; meals, the diet plan and water; weights and measurements; check-ins; sleep they logged and how long they slept last night; blood pressure and glucose they typed in; streaks, challenges and snap titles; notes the coach saved, promises and reminders;
- the phone's date, time and time zone.

The API sends this to Anthropic (Claude). If Anthropic can't be reached, OpenAI answers instead. Voice notes go to OpenAI to be written out as text: in the chat that's covered by the coach's permission, and the optional voice note during signup asks on its own first. Until the person says yes, nothing is recorded or sent. Saying no to the coach later stops voice notes too.

To stop any one caller overusing the paid AI routes (coach, voice notes, Snap, barcode lookups), the API counts calls by account when someone is signed in and by IP address when not. The counts are kept in the server's memory for at most a day and aren't stored anywhere.

Nothing else from Apple Health or Health Connect leaves the phone: steps, heart rate, heart rate variability, calories burned and glucose from a device stay on it, and the coach is only told that such data exists. The API still rejects `importedHealth`.

Messages that look like an emergency, self-harm or a question about medicine doses are answered on the phone and not sent.

The coach can search the web on the server. It is told to keep the person's name, health, weight and anything else about them out of a search, and to add only their city when the answer depends on where they are. The pages behind a fact are kept with the message on the phone and aren't shown.

The coach keeps notes on what it's told (a city, an old injury, a promise) on the phone, never anything about self-harm. All of them can be read and deleted in the chat (tap the coach's name). Its reminders are local notifications on the phone. Deleting the account deletes the chat, the notes, the voice recordings and the reminders.

## Health data

When you connect Apple Health or Health Connect, FLEX stores daily aggregates (and provenance) in on-device SQLite for Progress, Activity, and Weekly insights. Raw samples are not uploaded to the coach API — the API rejects a coach request that includes an `importedHealth` field. You can clear imported health data in Settings → Privacy without deleting manual glucose, BP, or sleep logs. Analytics and ads are not wired.

## Export and delete

Export shares a JSON document of local logs through the system share sheet, including Snap metadata, the coach chat (with what each voice note said) and the coach's notes, but not photo or voice files. Delete removes that device account, Snap photo files, coach voice recordings and coach reminders. For a cloud account it first deletes the account from the cloud, which takes everything synced to it (each cloud table cascades from the account); if that can't be done, nothing is deleted and the person can try again.

## Wellness scope

The app is a wellness log for adults. It does not diagnose conditions or prescribe diets. Energy estimates are refused for minors and for pregnancy, breastfeeding, eating-disorder risk, or a flagged need for clinical care. Coach and Snap remarks are guidance only — never medication dosing advice.

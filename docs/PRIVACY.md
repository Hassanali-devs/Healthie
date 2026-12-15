# Privacy notes for this build

FORMIQ in this repository stores the account, profile, workouts, meals, water, weights, measurements, check-ins, and coach messages in a SQLite file on the device.

Imported Apple Health and Health Connect samples are not collected. The API rejects a coach request that includes an `importedHealth` field. Analytics and ads are not wired.

Export shares a JSON document of local logs through the system share sheet. Delete removes that device account. Neither action talks to a hosted user service, because none is connected.

The app is a wellness log for adults. It does not diagnose conditions or prescribe diets. Energy estimates are refused for minors and for pregnancy, breastfeeding, eating-disorder risk, or a flagged need for clinical care.

Photos and meal scans are not uploaded. The camera form coach does not capture frames.

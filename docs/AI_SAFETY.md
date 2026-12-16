# AI safety for this slice

## Coach chat

Coaching text may come from `@flex/fitness-engine` on-device rules and, when configured, a remote model via the FLEX API.

The coach may only cite counts and labels the caller passes in: completed sessions, planned sessions, meals logged today, check-ins, profile tags, memory notes, and recent Snap summaries.

Messages that look like chest pain, fainting, severe breathing trouble, or self-harm get an urgent response and no workout suggestion. Pain or injury gets a stop-and-get-assessed reply, not a treatment plan. Medication dosing requests are refused.

Proposed actions always require confirmation. Applying a proposal writes a new plan version and does not rewrite completed sessions.

## Snap vision

Snap sends consented photos (and optional profile context: conditions, allergens, diet, today's totals, memory notes) to the FLEX API for vision analysis.

Safety decisions for Snap are owned by `@flex/fitness-engine` `refineSnap`:

- Allergen cross-checks against the user profile can force an **avoid** verdict and block auto-log.
- Condition-aware flags (for example high carbs with diabetes tags) can raise **caution**.
- Portions are estimates with an explicit kcal range — never presented as lab-accurate.
- Auto-log only runs for meal/drink snaps with medium/high confidence and non-avoid verdicts, and can be disabled in settings.
- Grocery shelves, menus, and packaged products are verdict-only until the user confirms they ate them.

Imported wearable/lab samples are still not accepted on the coach API. Snap does not invent glucose, BP, or sleep values.

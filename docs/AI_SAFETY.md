# AI safety for this slice

## Coach chat

Once someone allows AI answers (asked once, in the chat, before anything leaves the phone), replies come from Claude through the FLEX API: `claude-opus-5-5` unless `ANTHROPIC_COACH_MODEL` or `ANTHROPIC_MODEL` names another model, and OpenAI if Anthropic can't be reached. Without that permission, or without a connection, the phone answers by itself from `@flex/fitness-engine` (`coachConversation`).

The coach is the product centre: it knows the person's plan, logs and goal, answers whatever they ask, says what to do next, and holds accepted training and diet plans.

**Accountability stance:** name what is wrong or important (missed meals, missing diet plan, skipped sessions, protein shortfalls, meds rhythm, condition-aware glucose logs). Do not default to “take it easier,” shorten, or deload because of low energy, busyness, or incomplete logs. Ease only when the user explicitly asks — state the tradeoff, then require confirmation. Accountability is not cruelty: no body shame, crash diets, or eating-disorder enablement. When calories are hidden, still insist on logging planned meals and habits without calorie pressure.

**What it knows.** The phone writes the coach's notes on the person from its own logs (`buildCoachDossier`): profile, goal and the pace to it, today's plan, the training week, recent workouts and lifts, food, runs, sleep, body numbers, momentum, saved notes, promises and reminders, plus the local date and time. The model may cite only those notes, what the person says, and what a web search returns. Numbers on cards are worked out again on the phone from checked values, never copied from the model's words.

**Web search.** The model can search (up to 3 searches a reply, none in the opener) when an answer depends on something current or local: weather, opening hours, events, prices, results. The prompt forbids putting the person's name, health, weight or anything else about them in a query; their city goes in when the answer depends on it. The person isn't told a search happened. The pages it used stay with the message on the phone, so the coach can say where a fact came from if asked, and are never shown. Anthropic's terms ask for citations when its output is shown to end users; whether hidden search meets that is a question for legal review before release.

**Lines it doesn't cross.**
- Messages that look like self-harm, a possible emergency (chest pain, fainting, severe breathing trouble, one side going weak) or a request for medicine doses are answered on the phone with a fixed reply (`coachGate`) and not sent to the model. The model has the same rules, for anything the patterns miss. The self-harm reply gives a help line for the person's country, worked out from the phone's time zone.
- The model is told not to diagnose or advise on doses, or on starting, stopping or skipping medicine, and the server holds back any reply that still reads like dosing advice (`withoutDosing`).
- Pain goes to the model, which is told to have them stop the movement that sets it off, offer one that doesn't hurt, and leave sharp pain, swelling, numbness or pain lasting a few days to a doctor or physio. Signs of disordered eating get no numbers and no praise for restriction.
- It doesn't bring up being an AI, and says so plainly if sincerely asked. The permission panel says it before the first message.
- Notes about self-harm are never saved, whoever wrote them.
- If Claude declines a reply on safety grounds, the server retries on the fallback model Anthropic picks (`fallbacks: "default"`).

**Actions.** The coach can put cards under its texts: log food, a planned meal, water, weight, sleep, a check-in, measurements, blood pressure, glucose, meds, a workout or a run; open a screen; set a reminder; change the plan (shorten, swap an exercise, move a session, rebuild the week, change targets or a meal). Nothing happens until the person taps. Logs and reminders happen on the tap and can be undone from the chat. Plan changes open a review page that shows the week before and after, and apply only on Apply; they can be undone too. A meal swap containing one of the person's allergens is dropped on the server. Applying a change writes a new plan or diet-plan version and never rewrites finished sessions or meal history.

## Snap vision

Snap sends consented photos (and optional profile context: conditions, allergens, diet, today's totals, memory notes) to the FLEX API for vision analysis.

Safety decisions for Snap are owned by `@flex/fitness-engine` `refineSnap`:

- Allergen cross-checks against the user profile can force an **avoid** verdict and block auto-log.
- Condition-aware flags (for example high carbs with diabetes tags) can raise **caution**.
- Portions are estimates with an explicit kcal range — never presented as lab-accurate. Vision prompts and `stabilizePortionGrams` bias toward typical cooked servings so camera angle/zoom does not wildly inflate grams; the review UI lets the user scale Smaller / Looks right / Larger before logging.
- Auto-log only runs for meal/drink snaps with medium/high confidence and non-avoid verdicts, and can be disabled in settings.
- Grocery shelves, menus, and packaged products are verdict-only until the user confirms they ate them.

Imported wearable/lab samples are still not accepted on the coach API (`importedHealth` gets a 400). Snap does not invent glucose, BP, or sleep values.

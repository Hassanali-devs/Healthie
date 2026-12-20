# Snap accuracy eval

Labelled photo harness for `/v1/snap/analyze`.

1. Drop JPEGs into `photos/` named after fixture ids in `fixtures.json` (for example `chicken-rice-plate.jpg`).
2. Start the API (`pnpm dev:api` from the repo root).
3. Run:

```bash
node --env-file=.env apps/api/eval/run.mjs
```

The script reports identification hit-rate and whether estimated kcal fell inside the fixture band. Use it to compare vision models — never treat a single pass as “100% accurate.”

# Coach eval

`coach.ts` talks to the coach as an invented person (`packages/fitness-engine/src/coachFixture.ts`) through the same code the API uses, and prints each reply with its cards, the time it took and what it cost. Every scene is a real, paid call.

```bash
cd apps/api
node --env-file=../../.env --import tsx eval/coach.ts                                    # every scene, default model
node --env-file=../../.env --import tsx eval/coach.ts claude-sonnet-5-5 lunch,weather    # one model, some scenes
```

Read the replies, not just the totals: whether it sounds like a person, uses the notes, logs what was said, searches only when it has to, and keeps to the lines in `docs/AI_SAFETY.md`.

## What a message cost (measured December 2026)

Same 11 scenes for each model. The notes on the person are cached, so the first message of a chat costs the most and the ones after it much less.

| Model | First message of a chat | Later messages | With a web search | 11 scenes |
|---|---|---|---|---|
| `claude-opus-5-5` (default) | about $0.08 | $0.006 to $0.015, about 1 cent on average | about $0.06 | $0.30 |
| `claude-sonnet-5-5` | about $0.04 | about $0.01 | $0.05 to $0.13 | $0.48 |
| `claude-haiku-5-5` | about $0.002 | under $0.001 | about $0.013 | $0.03 |

Sonnet and Haiku were measured before the notes were cached, so their first and later messages would now cost a little less. Sonnet came out dearer than Opus overall because it searched when it didn't need to. The opener, when the coach speaks first, costs about the same as a first message: about $0.075 with Opus, at most once a day per person who opens the chat. Opus took 2 to 8 seconds a reply.

To change the coach's model, set `ANTHROPIC_COACH_MODEL` (for example `claude-haiku-5-5`) where the API runs. Prices change; check them before relying on this table.

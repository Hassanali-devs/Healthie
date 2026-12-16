# Snap accuracy eval

Labelled photo harness for `/v1/snap/analyze`.

1. Drop JPEGs into `photos/` named after fixture ids in `fixtures.json` (for example `chicken-rice-plate.jpg`).
2. Start the API (`pnpm dev:api` from the repo root).
3. Run:

```bash
node --env-file=.env apps/api/eval/run.mjs
```

The script reports identification hit-rate and whether estimated kcal fell inside the fixture band. Use it to compare vision models — never treat a single pass as “100% accurate.”

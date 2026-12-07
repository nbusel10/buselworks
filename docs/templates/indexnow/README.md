# IndexNow copy pack

Copy these files into a client repository and adapt paths. Behavior and protocol live in [`../../indexnow.md`](../../indexnow.md). Reference: Dr. Bluma Sapir.

## Files

| File | Copy to (typical) |
| --- | --- |
| `indexnow.json.example` | `src/indexnow.json` or `design/src/indexnow.json` (rename; generate a new key) |
| `key.txt.example` | `public/{YOUR_KEY}.txt` (rename file to `{key}.txt`; body = key only) |
| `indexnow.mjs` | `scripts/indexnow.mjs` |
| `routes.example.json` | Shape for `--routes` / project route registry bridge |
| `github-production-snippet.yml` | Merge into the existing production deploy workflow |
| `github-indexnow-workflow.yml` | `.github/workflows/indexnow.yml` |

## Minimal package scripts

```json
{
  "scripts": {
    "indexnow:dry-run": "node scripts/indexnow.mjs --mode dry-run --scope auto --publish-dir ./out --routes ./src/seo-routes.json --config ./src/indexnow.json --write-manifest ./.tmp-indexnow-manifest.json",
    "indexnow:dry-run:initial": "node scripts/indexnow.mjs --mode dry-run --scope initial --publish-dir ./out --routes ./src/seo-routes.json --config ./src/indexnow.json --write-manifest ./.tmp-indexnow-manifest.json"
  }
}
```

Adjust `--publish-dir`, `--routes`, and `--config` for the architecture (see parent doc).

## Gitignore

```
.tmp-indexnow-manifest.json
.tmp-indexnow-changed.json
```

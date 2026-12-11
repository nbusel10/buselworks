# IndexNow copy pack

Copy these files into a client repository and adapt paths. Behavior and protocol live in [`../../indexnow.md`](../../indexnow.md). Reference: Dr. Bluma Sapir (including the full-tree manifest FTP recovery).

## Hard rules

1. **Standalone** `github-indexnow-workflow.yml` → `.github/workflows/indexnow.yml`: **never** build the site or use `FTP-Deploy-Action`. Use `--live` + single-file `ftp-put-one-file.sh` / `curl -T` for the manifest only.
2. **Production deploy** snippet: never set FTP `local-dir` to `.indexnow-current/` alone. Stage `indexnow-manifest.json` into the full publish tree, FTP that tree, then run the post-workflow live key check. CI submits must use `--hard-fail`.

## Files

| File | Copy to (typical) |
| --- | --- |
| `indexnow.json.example` | `src/indexnow.json` or `design/src/indexnow.json` (rename; generate a new key) |
| `key.txt.example` | `public/{YOUR_KEY}.txt` (rename file to `{key}.txt`; body = key only) |
| `indexnow.mjs` + `indexnow-live.mjs` | `scripts/` (helper supports `--live` for standalone workflows) |
| `ftp-put-one-file.sh` | `scripts/` (standalone manifest upload only) |
| `routes.example.json` | Shape for `--routes` / project route registry bridge |
| `github-production-snippet.yml` | Merge into the existing production deploy workflow (full-tree FTP + post-workflow key check) |
| `github-indexnow-workflow.yml` | `.github/workflows/indexnow.yml` |
| `wordpress.md` | WordPress adaptation notes |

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
.tmp-indexnow-previous.json
.tmp-indexnow-publishable.json
.tmp-indexnow-changed.json
.indexnow-previous/
.indexnow-current/
```

## Hardening checklist (required in CI)

- `--hard-fail` on production / live manual submits; withhold manifest on failure
- `--publishable` when writing `out/indexnow-manifest.json` after `urls` scope (merge baseline)
- HTTP **202** logged as pending key validation; post-workflow `--verify-key-only`
- Manifest FTP: `local-dir: ./out/` only — never `.indexnow-current/`
- Staging deploy jobs must not call IndexNow

# IndexNow standalone safety report — Buselworks

Date: 2026-12-11. **No commit, push, deploy, or live IndexNow POST** in this pass.

## Changes

- `scripts/indexnow.mjs`: `--live` mode (production sitemap + live HTML fingerprints).
- `.github/workflows/indexnow.yml`: live-only; single-file FTP PUT; no build / no FTP-Deploy-Action.
- `scripts/check-indexnow-standalone-safety.mjs`, `scripts/indexnow-live.test.mjs`, `scripts/ftp-put-one-file.sh`.

## Regression

| Check | Result |
| --- | --- |
| `node scripts/check-indexnow-standalone-safety.mjs` | Pass |
| `node --test scripts/indexnow-live.test.mjs` | Pass |
| Production `deploy.yml` still includes IndexNow | Pass (unchanged) |

## Local dry-run

```powershell
node scripts/indexnow.mjs --live --mode dry-run --scope auto --routes src/seo-routes.json --config src/indexnow.json --asset-normalize next --skip-key-check
```
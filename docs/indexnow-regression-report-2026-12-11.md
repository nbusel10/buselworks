# IndexNow regression report — Buselworks (buselworks.com)

**Executed:** 2026-12-11. No commit, push, deploy, production file changes, or live IndexNow POST to api.indexnow.org.

## Tests performed and results

| Test | Result |
| --- | --- |
| `node scripts/check-indexnow-standalone-safety.mjs` | **PASS** |
| `node --test scripts/indexnow-live.test.mjs` | **PASS** (2/2) |
| Live `--live` dry-run (`scope auto`) | **PASS** — 5 canonical URLs from production sitemap |
| Live sitemap authority vs repo routes | **PASS** — repo `seo-routes` indexable set matches 5 live URLs |
| Unpublished route rejection (fixture unit test) | **PASS** |
| `--mode dry-run` (no POST) | **PASS** — log: “Dry-run: skipping … IndexNow API call” |
| `--mode submit` + `--hard-fail` + dead endpoint | **PASS** — exit code **1** after retries |
| `--publishable` partial URL merge (live) | **PASS** — stale `/work/` preserved; `/about/` advanced |
| HTTP 202 messaging in `scripts/indexnow.mjs` | **PASS** — logs pending validation, not confirmed |
| Production key `bd0bea4f…` live vs repo | **PASS** |
| `node scripts/ftp-put-mock-regression.mjs` (local mock FTP) | **PASS** — only `indexnow-manifest.json` changed |
| Production `deploy.yml` still uses `--publish-dir` IndexNow | **PASS** (unchanged) |
| Workflow mutex with production deploy | **PASS** (corrected) — `indexnow.yml` concurrency `deploy-greengeeks` |

## Live canonical URL count

**5** (`https://buselworks.com/sitemap.xml`)

## Workflow safety verification

Standalone `indexnow.yml`: no build steps, no `FTP-Deploy-Action`, requires `--live`, manifest upload via `ftp-put-one-file.sh` only. Default `dry_run: true`; FTP PUT step gated on `dry_run == false` and successful submit.

## Additional corrections this pass

- Shared deploy mutex: `.github/workflows/indexnow.yml` concurrency → `deploy-greengeeks`
- `scripts/ftp-put-mock-regression.mjs` + template copy
- Standards updates in `docs/indexnow.md`, `.cursor/rules/indexnow-and-seo-standards.mdc`

## Remaining risks / limitations

- Buselworks production deploy shares `deploy-greengeeks` with **staging** deploy; standalone IndexNow also waits on staging runs (intentional host mutex, may delay manual IndexNow during staging).
- Mock FTP uses local `ftp-srv` (devDependency installed with `npm install --no-save` for the test run only).
- Live dry-runs require network; no offline guarantee for `--live`.

## Files changed (this regression pass)

`docs/indexnow-regression-report-2026-12-11.md`, `docs/indexnow.md`, `.cursor/rules/indexnow-and-seo-standards.mdc`, `.github/workflows/indexnow.yml`, `scripts/ftp-put-mock-regression.mjs`, `docs/templates/indexnow/*` (mutex + mock script)

## Recommended next steps

1. After approval: run standalone workflow with `dry_run=true` in GitHub to confirm CI logs.
2. Corrective live submit only via approved production or standalone with `dry_run=false` when ready.
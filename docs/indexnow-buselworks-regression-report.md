# IndexNow regression report — buselworks.com

Regression checks for the marketing site IndexNow rollout. **No live IndexNow POST** and **no production environment approval** were performed for this pass.

**New key:** `bd0bea4f48f44caa93367ae5c0b907ca` (`src/indexnow.json`, `public/bd0bea4f48f44caa93367ae5c0b907ca.txt`)

**Indexable routes:** `/`, `/work/`, `/services/`, `/about/`, `/contact/` (5). `/portfolio-concepts/` omitted (`robots: noindex`).

## Regression matrix

| Regression | Pass criteria | Result |
| --- | --- | --- |
| Manifest FTP uses full publish tree | `local-dir: ./out/` only — never `.indexnow-current/` | **Pass** — all FTP steps in `deploy.yml` and `indexnow.yml` use `./out/` |
| Staging has no IndexNow | Staging job is build + FTP only | **Pass** — `deploy-staging` has no IndexNow steps |
| Manifest staged into `out/` | `--publishable --write-manifest out/indexnow-manifest.json` after success / `skip` | **Pass** — production job stage step |
| CI hard-fail withholds baseline | Notify uses `--hard-fail`; publish gated on `steps.indexnow.outcome == 'success'` or `skip` | **Pass** |
| `urls` scope merges baseline | Stale fingerprints on non-submitted URLs preserved | **Pass** — see local evidence |
| HTTP 202 messaging | Submit helper logs pending key validation | **Pass** — `scripts/indexnow.mjs` (Christina-hardened copy) |
| Post-workflow key check | `always() && !cancelled()` + `--verify-key-only` | **Pass** — production deploy job |
| Build gate | Key file present in `out/` after export | **Pass** — `validate-indexnow.mjs` in `npm run build` |
| No live POST in local tests | Dry-run only | **Pass** |

## Local dry-run evidence

Production-shaped build (PowerShell):

```powershell
$env:NEXT_PUBLIC_SITE_ENV="production"
$env:NEXT_PUBLIC_SITE_URL="https://buselworks.com"
$env:NEXT_PUBLIC_GA_ID="GT-WV3PSCDX"
npm run build
```

| Test | Result |
| --- | --- |
| `npm run indexnow:dry-run` | Plans 5 added URLs (no previous manifest) |
| `npm run indexnow:dry-run:initial` | Plans 5 URLs (initial scope) |
| Second pass `auto` with `.tmp-indexnow-manifest.json` | `submit: (none)`, unchanged: 5 |
| Key in `out/` | `out/bd0bea4f48f44caa93367ae5c0b907ca.txt` OK |

**Partial `urls` publishable merge:**

1. Copied dry-run manifest to `.tmp-indexnow-previous.json`.
2. Set stale fingerprint on `https://buselworks.com/work/`.
3. Ran `--scope urls` for `https://buselworks.com/about/` with `--publishable`.

Result: work URL retained stale fingerprint; about listed as sole submit URL; publishable manifest message confirmed merge.

**Hard-fail drill (no live API):**

```bash
node scripts/indexnow.mjs --mode submit --scope initial ... --endpoint http://127.0.0.1:9/indexnow --skip-key-check --hard-fail
```

Exited **1** after retries (manifest publish steps would not run in CI).

## Production follow-up (operator)

After the next **approved** production deploy:

1. Confirm `/{key}.txt` is HTTP 200 + exact plain text before IndexNow POST and after the workflow (`Verify IndexNow key still public`).
2. Confirm IndexNow logs HTTP **200** or **202**; if **202**, rely on the post-workflow key check.
3. Confirm `indexnow-manifest.json` appears only when notify succeeded or scope was `skip`.
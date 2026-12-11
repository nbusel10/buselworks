# IndexNow implementation template (Buselworks)

Reusable IndexNow standard for every Buselworks production website. Reference implementation: **Dr. Bluma Sapir** (`drblumasapir.com`) — production deploy accepted with HTTP 202 for all canonical URLs.

Official protocol: [https://www.indexnow.org/documentation](https://www.indexnow.org/documentation)  
Endpoint: `https://api.indexnow.org/indexnow`  
Agency SEO parent doc: [`buselworks-technical-seo-ai-visibility.md`](./buselworks-technical-seo-ai-visibility.md)  
Copyable files: [`templates/indexnow/`](./templates/indexnow/)

## Requirement

IndexNow is a **standard launch requirement**, not an optional add-on. Every new Buselworks site and every production SEO retrofit must ship:

1. A unique verification key file at the production site root
2. Manifest comparison against the last successful submission
3. Automatic IndexNow submission on production deploys
4. Failed-submission retries (baseline does not advance on failure)
5. A manual workflow for verify / initial / URL troubleshooting
6. Dry-run and live testing requirements before calling the rollout complete
7. Manifest FTP that **cannot** delete `{key}.txt` or other production files
8. A post-workflow live key check proving `{key}.txt` is still public after the entire deploy finishes

Do not implement IndexNow on staging or preview hosts.

## What it does

After a successful production upload, the deploy job notifies participating search engines that canonical pages were added, updated, or deleted. Staging, preview hosts, assets, and unchanged pages are never submitted.

Failed IndexNow attempts do **not** advance the fingerprint baseline. The previous `indexnow-manifest.json` stays on the server (or in WordPress options), so the next successful production path retries the same added/updated/deleted URL set.

## Pieces to ship

| Piece | Purpose |
| --- | --- |
| `indexnow.json` (or equivalent config) | Key + API endpoint |
| `{key}.txt` at the public site root | Ownership proof; contents = the key only |
| `scripts/indexnow.mjs` (or architecture equivalent) | Diff, key check, POST, retries, dry-run |
| Production workflow IndexNow steps | Fetch previous manifest → deploy site → submit → publish new manifest only on success |
| Manual `IndexNow` workflow | Verify / initial / URL troubleshooting |
| Build validation | Fail the build if the key file is missing or mismatched |

Generate a **new key per site** (8–128 chars, `a-zA-Z0-9-`). A UUID without dashes is fine:

```bash
node -e "console.log(require('crypto').randomUUID().replace(/-/g,''))"
```

Put that value in config and in `{key}.txt` (file contents = the key only). Never reuse another site's key.

## Diff model (required behavior)

1. Before the production upload, download `https://{production-host}/indexnow-manifest.json` if it exists. This file is the last **successful** IndexNow baseline.
2. Fingerprint each canonical page from the shared route registry (normalize churny asset hashes so pure bundle renames do not force a resubmit).
3. Upload the site, but **exclude** `indexnow-manifest.json` so a failed notification cannot overwrite the baseline.
4. After upload, verify `https://{production-host}/{key}.txt` returns **HTTP 200**, a non-HTML content type, and the exact plain-text key (not an HTML fallback / soft 404).
5. POST added, updated, and deleted canonical URLs to `https://api.indexnow.org/indexnow`. Deleted URLs come from the previous manifest even when they are gone from the current sitemap.
6. Only after IndexNow succeeds (or the operator chooses `skip`) publish the new `indexnow-manifest.json`.
7. After the entire workflow (including manifest FTP), verify `{key}.txt` is still HTTP 200 with the exact plain-text key.

### Critical: never FTP the manifest from a one-file folder

`SamKirkland/FTP-Deploy-Action` sync-deletes server files that are missing from `local-dir`. Uploading from a folder that only contains `indexnow-manifest.json` (for example `.indexnow-current/`) will wipe the live site — including `{key}.txt`, HTML, assets, and `.htaccess`.

This is the Bluma production incident: IndexNow returned HTTP 202, then the manifest-only FTP deleted the public verification key.

**Required safe pattern:**

1. Keep excluding `indexnow-manifest.json` from the main site FTP (so a failed IndexNow does not advance the baseline).
2. After IndexNow succeeds (or `skip`), copy the new manifest into the full publish tree (`publish/`, `out/`, `dist/`, or web root).
3. FTP that **full site tree** again so the sync only adds/updates the manifest and cannot delete the rest of production.
4. Never set `local-dir` to `.indexnow-current/` or any directory that contains only the manifest.

Scope rules:

| Scope | Behavior |
| --- | --- |
| `auto` | No previous successful manifest → submit every current canonical URL once. Later runs submit only the diff. |
| `initial` | Force every current canonical URL. |
| `urls` | Submit only the supplied absolute production canonical URLs (must exist in current pages or previous manifest). |
| `skip` | Deploy without notifying; still advance the baseline when used intentionally. |
| `verify-only` | Check the live key file only (manual workflow). |

Identical fingerprints produce an empty submission list. That is success: nothing to notify.

## Retries and key-validation failures

Two retry layers:

1. **In-request retries** inside the submit helper: network errors, HTTP 408/5xx, and HTTP 429 (honor `Retry-After` when present). Default: up to 4 retries with exponential backoff from ~1.5s.
2. **Cross-deploy retries**: production uses `--hard-fail` (or equivalent) with `continue-on-error` on the IndexNow step so the website deploy stays green, but the new manifest is withheld. The next production deploy fetches the old baseline and retries the same URL set.

**Key validation must not permanently discard pending URLs.**

- Live key check runs before the IndexNow POST.
- If the key is missing, returns HTML, or mismatches, the submit helper must **hard-fail** in CI (`--hard-fail`).
- Soft-fail is for local/ad-hoc only. Soft-fail + “publish manifest on step success” would mark the IndexNow step successful, advance the baseline, and permanently drop the URLs that still needed submission.
- Withhold the new remote manifest whenever key verification or the IndexNow POST fails, so the next production deploy recomputes and retries the same pending set.

## Manual workflow options

Keep a dedicated GitHub Actions workflow (or WordPress admin / WP-CLI path) that does **not** redeploy the whole site by default preference for normal releases — production already notifies. Use the manual path for:

- `verify-only` — prove `{key}.txt` is public and exact
- `initial` — force a full resubmit after a major content rewrite
- `urls` — submit one or more specific canonical URLs while troubleshooting
- `auto` — replay the diff against the live baseline without a full content deploy
- `dry_run=true` (default for manual) — print the plan without POSTing

Keep `dry_run=true` until you intend a live POST.

### Standalone `indexnow.yml` (critical safety rule)

The dedicated **IndexNow** GitHub Actions workflow must **never** deploy website content. It exists only for verify / initial / URL / auto troubleshooting when you are **not** running a full production deploy.

| Rule | Standalone `indexnow.yml` | Production deploy workflow |
| --- | --- | --- |
| Build site | **Never** (`npm run build`, `pnpm build`, `render-public`, etc.) | Yes — intentional production build |
| Fingerprints | **`--live`**: fetch production `sitemap.xml` + live HTML | Local publish dir from the build just produced |
| Manifest FTP | **Single-file** `curl -T` / `scripts/ftp-put-one-file.sh` only | Stage manifest into full publish tree; **full-tree** `FTP-Deploy-Action` is OK because that tree is the deploy artifact |
| `FTP-Deploy-Action` | **Forbidden** | Allowed for the site + staged manifest |

**Why:** A standalone workflow that builds the current git branch and FTP-syncs `publish/` / `out/` / `dist/` can push **unpublished branch content** to production (Dr. Bluma incident class).

Regression gate (every repo): `node scripts/check-indexnow-standalone-safety.mjs` — fails if the standalone workflow builds the site or uses full-tree FTP. Unit tests in `scripts/indexnow-live.test.mjs` prove off-sitemap URLs are refused in `--live` mode.

### Deployment capability boundary (permanent standard)

Only an **explicitly authorized production deployment workflow** may publish website content (HTML, assets, `.htaccess`, redirects, staging-shaped builds, full-tree FTP sync). SEO, analytics, indexing, maintenance, and diagnostic workflows must **not** have general website deployment capabilities.

| Workflow class | May build site | May full-tree FTP | May single-file manifest PUT | Fingerprints |
| --- | --- | --- | --- | --- |
| Production deploy | Yes | Yes (intended artifact) | Via staged manifest in publish tree | Local `--publish-dir` after build |
| Standalone IndexNow | **Never** | **Never** | **Yes** (`curl -T` / `ftp-put-one-file.sh` only) | **`--live`** (production sitemap + live HTML) |

Use a **shared GitHub Actions `concurrency` group** between standalone IndexNow and production deploy on the same site so they cannot run FTP against the host at the same time.

Mock FTP regression (no production): `node scripts/ftp-put-mock-regression.mjs` (requires Git Bash + optional `ftp-srv` for local server).

Local dry-run (no IndexNow POST):

```bash
node scripts/indexnow.mjs --live --mode dry-run --scope auto --routes src/seo-routes.json --config src/indexnow.json --asset-normalize next --skip-key-check
```

## Do not submit

- Staging or preview hosts
- Asset URLs (`/assets/*`, `/_next/static/*`, images, CSS, JS)
- `404` / non-canonical paths
- Query-string or hash variants
- Unchanged pages when a previous successful manifest exists
- Off-host URLs

## Testing requirements

Complete before calling IndexNow done on a site:

1. **Local dry-run after a production-shaped build**
   - Build the site the same way CI builds it.
   - `indexnow:dry-run` (auto) and `indexnow:dry-run:initial` print the plan and write a temp manifest.
   - Optional second pass: dry-run `auto` against the temp manifest and confirm `submit: (none)`.
2. **Build gate**
   - Force a missing or mismatched key file and confirm the build / validation fails.
3. **Staging**
   - Confirm staging still has `noindex` / `Disallow: /` and does **not** host a live IndexNow submission path that posts production URLs from staging deploys.
4. **First production run**
   - Deploy with `indexnow_scope=auto`.
   - Confirm `{key}.txt` returns HTTP 200 + exact key **before** the IndexNow POST and again **after** the entire workflow (including manifest FTP).
   - Confirm IndexNow returns HTTP 200 or **202**.
   - Confirm `indexnow-manifest.json` is published only after acceptance and lists every canonical URL.
5. **Failure / retry drill** (once per architecture family, or when changing the workflow)
   - Simulate a failed submit (or temporarily break the endpoint) and confirm the remote baseline does not advance.
   - Re-run production and confirm the same URL set is submitted again.
6. **No-op deploy**
   - Redeploy without content changes and confirm an empty submission list.

### Required regression tests (FTP / key survival)

These are mandatory whenever IndexNow workflows are added or edited:

| Regression | Pass criteria |
| --- | --- |
| Standalone workflow never deploys content | `indexnow.yml` has `--live`, no site build, no `FTP-Deploy-Action`; manifest via `curl -T` only (`check-indexnow-standalone-safety.mjs`) |
| Manifest FTP uses full publish tree (**production deploy only**) | `local-dir` is `publish/`, `out/`, `dist/`, or web root — **never** `.indexnow-current/` |
| Manifest is staged into that tree before FTP | Workflow copies `indexnow-manifest.json` into the publish dir after IndexNow success / `skip` |
| Key survives workflow | Live `/{key}.txt` is HTTP 200 + exact plain text after site FTP **and** after manifest FTP |
| Key failure withholds baseline | Failed live key check uses `--hard-fail`; Publish IndexNow manifest step does not run; previous remote manifest remains |
| Soft-fail cannot advance baseline in CI | Production / live manual submits do not use `--soft-fail` when publish is gated on step success |
| Pending URLs retry | After a hard-failed key check or POST, the next production `auto` run still plans the same added/updated/deleted set |

## Preserve existing website behavior

IndexNow is additive. Keep prerendering / static export, redirects, `robots.txt`, structured data, analytics, and FTP `dangerous-clean-slate: false` unchanged. The key file and manifest are ownership / baseline artifacts only.

---

## Architecture adaptations

Copy [`templates/indexnow/`](./templates/indexnow/) and adjust paths to the site’s publish directory and route registry. The protocol above does not change.

### React + Vite (static FTP) — Bluma / GreyEdge pattern

| Concern | Adaptation |
| --- | --- |
| Key file | `public/{key}.txt` (or `design/public/{key}.txt`) so Vite copies it to the publish root |
| Config | `src/indexnow.json` next to the SEO route registry |
| Routes | Same module / JSON that feeds sitemap + prerender |
| Publish dir | `dist/`, `publish/`, or project equivalent |
| Fingerprint | Hash HTML after normalizing `/assets/*.(js\|css)` content hashes |
| Deploy | Fetch baseline → FTP site (exclude manifest) → submit → stage manifest into publish tree → FTP **full** tree → post-workflow key check |
| Validation | Fail build if key file missing from the publish directory |

Reference: Dr. Bluma Sapir (includes the full-tree manifest FTP recovery). GreyEdge Group is the same stack family.

### Next.js (static export) — Christina / Buselworks pattern

| Concern | Adaptation |
| --- | --- |
| Key file | `public/{key}.txt` so `next build` / `output: 'export'` copies it into `out/` |
| Config | `src/indexnow.json` or `scripts/indexnow.json` |
| Routes | Shared registry used by `sitemap`, metadata, `llms.txt`, and static validation |
| Publish dir | `out/` |
| Fingerprint | Hash exported HTML after normalizing `/_next/static/` chunk hashes |
| Deploy | Same FTP baseline gate as Vite sites: full-tree manifest FTP + post-workflow key check |
| App Router note | Do not rely on a Node runtime on shared hosting. IndexNow runs in CI after export. |
| Validation | Extend the static HTML validator to require the key file |

If a future Next.js site runs on a Node host instead of static export, still prefer CI submission after production promote. Avoid submitting from preview deployments.

### Static HTML / PHP — R. Kidds pattern

| Concern | Adaptation |
| --- | --- |
| Key file | Commit `{key}.txt` at the web root (or generate it in `build/render-public.js`) |
| Config | `js/config.js` / build config holds origin; add `indexnow.json` beside build scripts |
| Routes | Same page list used by `build/render-public.js`, sitemap, and `llms.txt` |
| Publish dir | Repository web root or the built output directory the FTP job uploads |
| Fingerprint | Hash the final public HTML files the build writes |
| Deploy | Production workflow already swaps production `robots.txt` and strips `noindex`; add IndexNow after that upload using full-tree manifest FTP + post-workflow key check |
| Validation | Extend `build/validate-seo.js` to require the key file |

Do not submit layout-experiment HTML files that are not in the public route registry.

### WordPress

Buselworks WordPress sites must meet the same protocol even when there is no static publish directory.

| Concern | Adaptation |
| --- | --- |
| Key file | Serve `/{key}.txt` as a real plain-text response (mu-plugin rewrite, root file, or approved plugin that does not wrap HTML) |
| Config | Store key + endpoint in wp-config / environment; never commit production secrets that are not already public by design (the key file is public by protocol) |
| Routes | Public, indexable permalinks only (published posts/pages; exclude drafts, private, noindex, search, feeds) |
| Baseline | Store the last successful manifest in a site option **or** a publicly readable `indexnow-manifest.json` uploaded to the web root. Prefer a public manifest when the host allows it so operators can inspect the baseline. |
| Fingerprint | Prefer stable content identity: canonical URL + `post_modified_gmt` (and slug) rather than full rendered HTML, unless the theme build produces static HTML snapshots |
| Automatic submit | On publish / update / trash / unpublish of indexable content, queue URLs; submit from a durable job (Action Scheduler / cron). Do not advance the stored baseline until IndexNow returns 200/202 |
| Retries | Keep the pending URL set when submit fails; retry on cron and on the next content change |
| Manual options | WP-CLI command or admin tool: `verify-only`, `initial`, `urls`, `auto`, dry-run |
| Third-party plugins | Allowed only if they preserve: unique per-site key, production-only submits, retry-on-failure, and no staging submissions. Prefer a thin Buselworks mu-plugin when a marketplace plugin cannot meet the baseline gate |

WordPress Multisite: one key and one baseline per site (blog), not one key for the network.

---

## Rollout checklist (per site)

1. Confirm local/git access to the client repository.
2. Confirm the site already follows the technical SEO / AI visibility standard (route registry, crawlable HTML, robots, validation).
3. Generate a unique key; add config + `{key}.txt`.
4. Add the IndexNow script/helper and package scripts for dry-run.
5. Wire production workflow: fetch → deploy (exclude manifest) → submit → **stage manifest into full publish tree** → FTP full tree → **post-workflow key check**.
6. Add the manual IndexNow workflow (same full-tree FTP rule).
7. Extend the build validator for the key file.
8. Dry-run locally; push to staging without live IndexNow posts.
9. Run production with `auto`; confirm HTTP 202/200, published manifest, and post-workflow key survival.
10. Document the production key location and workflow inputs in the site’s deploy notes.

## Rollout status (do not deploy until approved)

| Site | Repo access (local) | Stack | IndexNow code | FTP wipe risk | Post-workflow key check |
| --- | --- | --- | --- | --- | --- |
| drblumasapir.com | `C:\WebProjects\DrBluma` | React + Vite | Production reference (recovered) | Fixed (full-tree FTP) | **Missing** — add before next production deploy |
| rkiddspizzaandwings.com | `C:\WebProjects\RKidds` | Static HTML | Implemented locally | Fixed (full-tree FTP) | **Missing** — add before first production IndexNow deploy |
| greyedgegroup.com | `C:\WebProjects\GreyEdgeGroup` | React + Vite | Implemented locally | Fixed (full-tree FTP) | **Missing** — add before first production IndexNow deploy |
| christinasbeautyroom.com | `C:\WebProjects\ChristinasBeautyRoom` | Next.js static export | Implemented locally | Fixed (full-tree FTP) | **Missing** — add before first production IndexNow deploy |
| buselworks.com | this repo | Next.js static export | Standards only; site workflow has no IndexNow yet | N/A until IndexNow is wired | Required when IndexNow is added |

Do not deploy IndexNow to production for the remaining sites until the post-workflow key check is added and the operator approves.

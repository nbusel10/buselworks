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

Scope rules:

| Scope | Behavior |
| --- | --- |
| `auto` | No previous successful manifest → submit every current canonical URL once. Later runs submit only the diff. |
| `initial` | Force every current canonical URL. |
| `urls` | Submit only the supplied absolute production canonical URLs (must exist in current pages or previous manifest). |
| `skip` | Deploy without notifying; still advance the baseline when used intentionally. |
| `verify-only` | Check the live key file only (manual workflow). |

Identical fingerprints produce an empty submission list. That is success: nothing to notify.

## Retries

Two layers:

1. **In-request retries** inside the submit helper: network errors, HTTP 408/5xx, and HTTP 429 (honor `Retry-After` when present). Default: up to 4 retries with exponential backoff from ~1.5s.
2. **Cross-deploy retries**: production uses `--hard-fail` (or equivalent) with `continue-on-error` on the IndexNow step so the website deploy stays green, but the new manifest is withheld. The next production deploy fetches the old baseline and retries the same URL set.

Local / ad-hoc submits may soft-fail. CI must hard-fail the IndexNow step when the baseline gate matters.

## Manual workflow options

Keep a dedicated GitHub Actions workflow (or WordPress admin / WP-CLI path) that does **not** redeploy the whole site by default preference for normal releases — production already notifies. Use the manual path for:

- `verify-only` — prove `{key}.txt` is public and exact
- `initial` — force a full resubmit after a major content rewrite
- `urls` — submit one or more specific canonical URLs while troubleshooting
- `auto` — replay the diff against the live baseline without a full content deploy
- `dry_run=true` (default for manual) — print the plan without POSTing

Keep `dry_run=true` until you intend a live POST.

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
   - Confirm `{key}.txt` returns HTTP 200 + exact key.
   - Confirm IndexNow returns HTTP 200 or **202**.
   - Confirm `indexnow-manifest.json` is published only after acceptance and lists every canonical URL.
5. **Failure / retry drill** (once per architecture family, or when changing the workflow)
   - Simulate a failed submit (or temporarily break the endpoint) and confirm the remote baseline does not advance.
   - Re-run production and confirm the same URL set is submitted again.
6. **No-op deploy**
   - Redeploy without content changes and confirm an empty submission list.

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
| Deploy | Production workflow: fetch baseline → FTP site (exclude manifest) → submit → FTP manifest |
| Validation | Fail build if key file missing from the publish directory |

Reference: Dr. Bluma Sapir. GreyEdge Group is the same stack family for rollout.

### Next.js (static export) — Christina / Buselworks pattern

| Concern | Adaptation |
| --- | --- |
| Key file | `public/{key}.txt` so `next build` / `output: 'export'` copies it into `out/` |
| Config | `src/indexnow.json` or `scripts/indexnow.json` |
| Routes | Shared registry used by `sitemap`, metadata, `llms.txt`, and static validation |
| Publish dir | `out/` |
| Fingerprint | Hash exported HTML after normalizing `/_next/static/` chunk hashes |
| Deploy | Same FTP baseline gate as Vite sites; wire into the existing production workflow |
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
| Deploy | Production workflow already swaps production `robots.txt` and strips `noindex`; add IndexNow after that upload |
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
5. Wire production workflow: fetch → deploy (exclude manifest) → submit → publish manifest.
6. Add the manual IndexNow workflow.
7. Extend the build validator for the key file.
8. Dry-run locally; push to staging without live IndexNow posts.
9. Run production with `auto`; confirm HTTP 202/200 and published manifest.
10. Document the production key location and workflow inputs in the site’s deploy notes.

## Next planned rollouts

| Site | Repo access (local) | Stack | IndexNow today |
| --- | --- | --- | --- |
| rkiddspizzaandwings.com | Yes — `C:\WebProjects\RKidds` → `nbusel10/R_Kidds` | Static HTML | Not implemented |
| greyedgegroup.com | Yes — `C:\WebProjects\GreyEdgeGroup` → `nbusel10/GreyEdgeGroup` | React + Vite | Not implemented |
| christinasbeautyroom.com | Yes — `C:\WebProjects\ChristinasBeautyRoom` → `nbusel10/christinas-beauty-room` | Next.js static export | Not implemented |

Do not modify, commit, push, or deploy those client sites until a dedicated rollout task says so.

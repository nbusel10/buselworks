# Buselworks technical SEO and AI visibility standard

Canonical Buselworks rules for client and agency websites. Reference implementations: GreyEdge (React + Vite), Christina’s Beauty Room (Next.js static export), R. Kidds (static HTML), and Dr. Bluma Sapir (React + Vite + IndexNow). Keep the host, routes, and copy in each project.

**IndexNow is required** on every production Buselworks website. See [`indexnow.md`](./indexnow.md) and [`templates/indexnow/`](./templates/indexnow/).

## Rendering

- The first HTML response for every indexable URL contains that page's headings, paragraphs, links, and metadata. An empty application root is a failed build.
- Prefer build-time rendering on static hosts. Do not add a long-running Node server for shared hosting.
- Do not hydrate a browser-captured DOM unless the markup is produced by the same server render the client hydrates. If capture and hydration can diverge, keep the snapshot visible and replace the root when the bundle loads. Do not hide the snapshot while waiting for JavaScript. A slow or failed bundle must leave the written page on screen.
- Block analytics hosts during the capture step. Keep `send_page_view` false when the application sends its own page view.

## One route registry

Sitemap, prerender / static export, `llms.txt`, IndexNow fingerprints, and validation import the same route module. Do not scrape slugs out of source text. Include only indexable URLs. Omit previews, redirects, the 404 page, and staging hosts. Omit `lastmod` unless the content has a real modification date.

## Metadata

Every indexable route has its own title, description, self-referencing canonical, Open Graph title, description, and URL, and an absolute share image. Those values are in the initial HTML and stay correct after client navigation. The 404 page is `noindex` and has no canonical.

## Crawlers

Keep search and retrieval tokens separate from training tokens.

Allow search and retrieval explicitly: OAI-SearchBot, ChatGPT-User, Googlebot, Bingbot, Claude-SearchBot, Claude-User, PerplexityBot, Perplexity-User, Applebot.

Keep that search list separate from training and grounding tokens. Do not add a `Disallow` for a token the site's previous robots.txt already allowed, including Google-Extended, GPTBot, ClaudeBot, and Applebot-Extended, unless the change is named and approved. Google-Extended is a robots.txt token, not a separate user agent you can assume from a synthetic request.

`robots.txt` cannot override a firewall 403. Test with documented user-agent strings and label those tests as simulated. Do not report that a vendor crawled the site unless the request came from that vendor's published network.

Do not `Disallow` a URL whose only removal method is `noindex`. A blocked URL is never recrawled, so the `noindex` is never seen. Leave retired preview URLs crawlable and return `noindex` or a real 404.

Development previews are excluded from the production bundle. Staging sends `noindex` and `Disallow: /`, and its host rules do not redirect it to production.

## Structured data

Use Schema.org types the page actually supports: Organization, WebSite, WebPage, Service, BreadcrumbList, Person, Article, CreativeWork, MedicalBusiness when appropriate, Restaurant/Menu when appropriate, and FAQPage only for questions visible in the HTML. Connect them with stable `@id` values. Do not invent dates, addresses, credentials, outcomes, ratings copied from other sites, or custom types. Do not treat valid structured data as a promise of rich results.

## llms.txt

A short index of who the organization is and which URLs explain the work. It does not replace crawlable HTML.

## IndexNow

After a successful production deploy, notify participating search engines of added, updated, and deleted canonical URLs.

- Host a unique per-site key file at `https://{production-host}/{key}.txt`.
- Diff against the last **successful** production `indexnow-manifest.json`.
- Submit only production canonical URLs from the route registry (plus deleted URLs retained in the previous manifest).
- Never submit staging, previews, assets, or the 404 page.
- IndexNow failures must not fail the website deploy, and must not advance the fingerprint baseline (so the next production deploy retries the same set).
- Never FTP the manifest from a one-file folder; stage it into the full publish tree and sync that tree (Bluma incident: one-file FTP deleted `{key}.txt` after HTTP 202).
- After the entire workflow, verify `{key}.txt` is still publicly accessible.
- Key-check / submit failures in CI must hard-fail so pending URLs are not discarded by advancing the baseline.
- Dry-run locally before the first live submission. Keep a manual IndexNow workflow for verify / initial / URL troubleshooting.

Full protocol, architecture adaptations, workflow snippets, and regression tests: [`indexnow.md`](./indexnow.md).

## Build gate

The production build fails if any indexable snapshot is missing written content, an H1, unique metadata, the correct canonical, structured data, or internal links; if the sitemap disagrees with the registry; if the IndexNow key file is missing or mismatched; if a preview leaks into the bundle; or if staging is left indexable.

## Redirects

On the canonical host, redirect HTTP to HTTPS, www to the apex (or the chosen preferred host), and `/index.html` to `/`. Preserve the path and query string. Unknown URLs return 404 with the branded page. Do not send unknown URLs to the homepage. Other domains are a separate host change and are not edited from the canonical site's rewrite rules.

## Deployment

FTP / static uploads must keep `dangerous-clean-slate: false` (or equivalent) so Search Console verification files and the previous IndexNow manifest survive until a successful notification publishes the new manifest. Exclude `indexnow-manifest.json` from the main site upload; publish it only after IndexNow succeeds or the operator explicitly chooses `skip`, and only by syncing the **full** publish tree (never a manifest-only directory).

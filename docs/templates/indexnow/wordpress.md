# WordPress IndexNow adaptation notes

Use with [`../../indexnow.md`](../../indexnow.md). WordPress must meet the same Buselworks requirements: unique key, baseline comparison, production-only automatic submits, failed-submission retries, manual verify/initial/urls, and testing.

## Recommended shape

1. **mu-plugin** `buselworks-indexnow.php` (preferred over a marketplace plugin when possible).
2. Public key response at `/{key}.txt` as plain text (root file or rewrite that never returns HTML).
3. Option `buselworks_indexnow_manifest` stores the last **successful** baseline:
   ```json
   {
     "generatedAt": "...",
     "origin": "https://example.com",
     "key": "...",
     "pages": {
       "https://example.com/about/": {
         "path": "/about/",
         "fingerprint": "<post_id>:<post_modified_gmt>"
       }
     }
   }
   ```
4. On `transition_post_status` / trash / unpublish of public indexable content, compute the pending URL set (added / updated / deleted). Do **not** write the new baseline yet.
5. Queue a durable job (Action Scheduler if available, otherwise WP-Cron) that:
   - Verifies the live key file
   - POSTs to `https://api.indexnow.org/indexnow`
   - Retries network / 408 / 429 / 5xx
   - Writes the baseline option only after HTTP 200/202
6. WP-CLI:
   - `wp buselworks indexnow verify`
   - `wp buselworks indexnow dry-run [--scope=auto|initial]`
   - `wp buselworks indexnow submit --scope=auto|initial|urls [--urls=...]`
7. Staging / local: hard-disable submissions when `wp_get_environment_type()` is not `production`, or when the site URL host is not the canonical production host.

## Do not

- Submit draft, private, password, or `noindex` URLs
- Submit staging hosts
- Advance the baseline after a failed key check or POST
- Soft-fail a key/API error and then write the successful baseline (that permanently discards pending URLs)
- Rely on a plugin that cannot withhold the baseline on failure
- Replace or delete the public `{key}.txt` response while updating the baseline

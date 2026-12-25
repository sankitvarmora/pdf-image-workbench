# Legal pages: notes for the review

The drafts are in `web/content/legal/`: `about.mdx`, `privacy.mdx` and `terms.mdx`. They were written from the code, not by a lawyer, and are not legal advice.

Until `legalReviewed` in `web/lib/legal.ts` is `true`, the pages say that they are drafts, search engines are told not to list them, and they aren't in the sitemap. **Anyone with the address can still open them.** A test fails if `legalReviewed` is `true` while a [BRACKET] is left.

## To fill in

| Placeholder | Who knows it |
|---|---|
| Legal name, address and city of the person or company | Owner |
| Contact email, and days to answer | Owner |
| Grievance officer: name, email, address | Owner, with the lawyer |
| Hosting companies, region, what their logs hold and for how long | Owner, once hosting is chosen |
| How long our own logs and emails are kept | Owner |
| If the virus scanner is on (`CLAMD_ADDR`). If not, delete that sentence | Owner |
| Courts for disputes, and the date the pages start | Lawyer, owner |

`siteName` in `web/lib/site.ts` is "Papertuck", a working name. The pages follow it.

## Where the statements come from

| Statement | Code or setting |
|---|---|
| Which tools use the browser and which the server | `onServer` in `web/lib/tools.ts`. The pages read it |
| Browser tools send no file | Browser tests of every browser tool, and `web/lib/security-headers.ts` |
| Results over 20 MB stay in the browser's storage until the tab closes | `web/lib/disk-files.ts` |
| Upload starts with the button, without the file's name | `web/lib/server-job.ts` |
| Upload deleted when the work ends, result after 1 hour, check every minute | `api/internal/worker/`, `api/internal/expiry/`, setting `FILE_TTL` |
| Programs have no internet connection | Sandboxes in `api/docker-compose.yml` |
| IP address kept for 10 minutes, and with job numbers for 1 hour after the last job | `api/internal/jobs/`, `api/internal/httpx/` |
| No IP address, file name or contents in our logs | Log lines in `api/` |
| Counts per tool and day kept for about a month | `keepDay` in `api/internal/jobs/stats.go` |
| What the usage counts hold | `web/lib/analytics.ts` and `analytics/README.md` |
| No cookies | `web/lib/cookie-free.test.ts` |
| Limits in the terms | `web/src/config/limits.ts`. The page reads it |

The pages describe one of two servers, as set by `NEXT_PUBLIC_CONVERTER_URL` in the build. **The live site uses the converter**, so give the lawyer that version:

| Statement with the converter | Code |
|---|---|
| Files are deleted when the new file has been sent, or when the visitor leaves | `serve` in `api/internal/direct/direct.go` |
| Programs have no internet connection | `RunAlone` in `api/internal/worker/child.go` |
| IP address or its range kept for up to 10 minutes, in memory only | `allow` in `direct.go` |
| Logs hold the tool, the time and the kind of error | `connect` in `direct.go` |

With the converter there is no virus scan, no Cloudflare check and no count of jobs per day. So delete the sentence about the virus scanner.

Two parts show only when a setting was there at build time: the usage counts (`NEXT_PUBLIC_UMAMI_URL` and `NEXT_PUBLIC_UMAMI_WEBSITE_ID`) and Cloudflare Turnstile (`NEXT_PUBLIC_TURNSTILE_SITE_KEY`). Give the lawyer a version with both.

## True only if hosting is set up this way

- HTTPS is used everywhere, including for the storage.
- The storage keeps no old versions and no backups of files.
- With the job API: `FILE_TTL` is 1 hour, and the API or a worker is always running to delete files.
- With the job API: the sandboxes have no network, as in the Compose file.
- Logs of the host, proxy and storage are described in the policy. They may hold IP addresses.
- Redis isn't backed up, or its backups are described too.

## Questions for the lawyer

1. Which parts of the Digital Personal Data Protection Act, 2023 and its Rules apply now, and which start later?
2. Is pressing the button on a page that says the file is uploaded enough as consent? Is a separate notice needed, and for which data may we rely on something else?
3. Must the notice be available in Hindi or other Indian languages? The pages are in English only, also for visitors of the Hindi tool pages.
4. What must we do for users under 18? We don't ask for an age.
5. Do the grievance officer rules of the IT Act and its Rules apply to us, and with which time limits?
6. Must we keep any logs for a fixed time, such as under the CERT-In directions? That could conflict with what the policy says we don't keep.
7. How far can we limit our responsibility for a free service, also under consumer law?
8. Should we do anything for visitors from the EU, the UK or elsewhere?
9. If files are stored or processed outside India, what must we say?

## Not covered

- The Help and Contact pages aren't built, so the pages give an email address.
- There is no list of open-source licences yet. `docs/ARCHITECTURE.md` section 3 asks for one.
- Refunds and billing are left out, because nothing is paid for.

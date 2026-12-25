# Job service

Processes files that a browser can't handle well. `api` takes uploads and answers questions about jobs. `worker` does the work, one per engine: `go`, `office` (LibreOffice) and `ocr` (Tesseract). The last two open files in a `sandbox` container that has no network. They share Redis (queue, job state, rate limits) and S3-compatible storage (files).

## Run it

```bash
docker compose up --build
```

To scan files for viruses too:

```bash
CLAMD_ADDR=clamav:3310 docker compose --profile scan up --build
```

ClamAV needs a minute to start. Until then jobs wait and are tried again, but only 3 times.

Stop it and delete its files:

```bash
docker compose --profile scan down -v
```

## Use it

First ask for a place, with the size of each file in bytes. Every limit is checked here, before anything is uploaded. `options` may be left out:

```bash
curl -d '{"tool":"merge-pdf","options":{},"files":[52100,48200]}' localhost:8080/jobs
```

The answer has an `id` and a `token`. Every other call needs the token. It isn't a login: it only stops other people from reading the job.

Then send the files, within 1 minute:

```bash
curl -H "Authorization: Bearer $TOKEN" -F files=@one.pdf -F files=@two.pdf localhost:8080/jobs/$ID/files
```

Then ask how it goes, and get the result:

```bash
curl -H "Authorization: Bearer $TOKEN" localhost:8080/jobs/$ID
```

```bash
curl -H "Authorization: Bearer $TOKEN" localhost:8080/jobs/$ID/download
```

The last one gives a signed `url` that works for 15 minutes without the token.

To stop a job and delete its files at once:

```bash
curl -X DELETE -H "Authorization: Bearer $TOKEN" localhost:8080/jobs/$ID
```

| Tool | Files | Options |
|---|---|---|
| `merge-pdf` | 2 to 20 PDFs | none. Off unless `SERVER_MERGE_PDF=true`, which `docker-compose.yml` sets |
| `word-to-pdf` | 1 DOCX or DOC | none |
| `excel-to-pdf` | 1 XLSX or XLS | none |
| `powerpoint-to-pdf` | 1 PPTX or PPT | none |
| `pdf-to-word` | 1 PDF | none |
| `html-to-pdf` | 1 HTML or MHTML file, never a web address | `paper`: `a4` (default) or `letter`. `landscape`: `false` (default) or `true` |
| `ocr-pdf` | 1 PDF | `language`: `en`, `hi` or `en+hi` (default). `output`: `pdf` (default) or `text` |

## Without a queue and storage

`cmd/direct` is the server of the live website, on Vercel. It has the tools of `office` only, and does a job while the visitor waits, over one WebSocket at `/convert/run`:

1. The browser sends `{"tool":"word-to-pdf","options":{},"files":[52100]}`, with the size of each file.
2. The server answers `{"status":"ready"}`. The browser sends the files, in pieces of up to 1 MB.
3. The server says `queued` while others are before you, then `running`.
4. It sends `{"status":"done","bytes":86000}` and the result in pieces, or `{"status":"failed","detail":"…"}`.

The files are on disk only during the job. Closing the connection stops it. A tool runs without a network, in a namespace of its own. There is no virus scan and no bot check. Limits per address are counted in memory, so each copy of the server has its own.

```bash
docker compose --profile direct up --build direct
```

```bash
TEST_DIRECT_URL=http://localhost:8090/convert/run go test -v -run Live ./internal/direct
```

[vercel.json](../vercel.json) in the root of the repository starts it beside the website.

## Test the real engines

`go test ./...` skips LibreOffice, Chromium and Tesseract where they aren't installed. To run those tests in the images:

```bash
CGO_ENABLED=0 go test -c -o internal/tools/tools.test ./internal/tools
```

```bash
docker run --rm --network none -v "$PWD/internal/tools:/t:ro" -w /t --entrypoint ./tools.test papertuck-office -test.v -test.run 'LibreOffice|Chromium'
```

```bash
docker run --rm --network none -v "$PWD/internal/tools:/t:ro" -w /t --entrypoint ./tools.test papertuck-ocr -test.v -test.run OCR
```

## Errors

A refused request gets problem JSON (RFC 9457) with a `code` for programs and a `detail` for people.

| Status | `code` |
|---|---|
| 400 | `invalid_request`, `invalid_form`, `unknown_tool`, `invalid_options`, `too_few_files`, `empty_file`, `upload_stopped` |
| 401 | `wrong_key`, only from the status page |
| 403 | `bot_check_failed` |
| 404 | `job_not_found`: wrong id, wrong token, or older than 1 hour |
| 409 | `job_not_done`, `already_uploaded` |
| 413 | `file_too_large`, `too_many_files`, `upload_too_large` |
| 415 | `wrong_file_type` |
| 429 | `too_many_requests` or `too_many_jobs`, with `Retry-After` |
| 503 | `busy` (with `Retry-After`), `unavailable` |

A job that fails later has `status: "failed"` and an `error` with a `code` and a `message`: `file_damaged`, `file_unreadable`, `file_has_password`, `no_text_found`, `text_already_there`, `too_many_pages`, `picture_too_large`, `unpacks_too_large`, `virus_found`, `took_too_long` or `processing_failed`. `file` is the number of the file, counted from 1.

## Abuse protection

The limits per address, per range and for the queue are in [.env.example](.env.example). What each one does is in [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md), section 9.4.

The bot check is Cloudflare Turnstile. It is off until both keys are set:

1. In the Cloudflare dashboard, add a Turnstile widget with the mode **Invisible**, and with the website's domain.
2. Set its site key as `NEXT_PUBLIC_TURNSTILE_SITE_KEY` when you build the website.
3. Set its secret key as `TURNSTILE_SECRET_KEY` here. Never commit it.

Set both or neither. With only the secret key, every upload is refused. When `ALLOWED_ORIGINS` has a public website, the API doesn't start without this key, unless you set `BOT_CHECK=off`.

To try it on your computer, use Cloudflare's test keys, which always pass: site key `1x00000000000000000000BB`, secret key `1x0000000000000000000000000000000AA`.

## Status page and alerts

The page is `/admin` on the website. Make a key, and set it as `ADMIN_KEY` here:

```bash
openssl rand -hex 32
```

With `docker compose`, the key is `local-admin-key-for-this-computer`.

To get the alerts on Telegram:

1. In Telegram, write to **@BotFather**, send `/newbot`, and copy the token. Treat it like a password.
2. Send your new bot any message, so it may write to you.
3. Open `https://api.telegram.org/bot<token>/getUpdates` and copy the number after `"chat":{"id":`.
4. Set `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` here, and your own `ALERT_JOBS_PER_DAY`.
5. To test it, set `ALERT_JOBS_PER_DAY=1` and convert a file. The message comes within a minute. If not, the API's log says why.

What the numbers mean and when they start again: [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md), section 11.1.

## Settings

[.env.example](.env.example) lists them all. File size, file count and page limits come from `web/src/config/limits.ts`.

Before production:

- Set `TRUSTED_PROXIES`, or all visitors behind the load balancer share one address: 3 jobs at a time for everyone together.
- Set both Turnstile keys, and list only our domain in the widget. The API checks the domain too, against `ALLOWED_ORIGINS`.
- Don't use the keys in `docker-compose.yml`. Everyone can read them, and the API refuses to start with them.
- Set `ADMIN_KEY` and the Telegram settings, or nobody hears of a costly day.
- Leave out the `go` worker. It only runs `merge-pdf`, which is off.
- Set `CLAMD_ADDR`. Without it, files aren't scanned.
- Allow `GET` from the website in the bucket's CORS rules. The browser downloads results from there.
- Set `ALLOWED_ORIGINS` here, and `NEXT_PUBLIC_API_URL` and `STORAGE_URL` when you build the website. `STORAGE_URL` is the address that download links start with.
- Put a lifecycle rule on the bucket that deletes `jobs/` after 1 day. The API and the workers delete files after 1 hour, but only while one of them runs.
- Turn off versioning on the bucket, or deleted files stay as old versions. Nothing starts while it is on, if the key may read that setting.
- Watch the log for "files stayed longer than we promise".

More about the design: [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md), sections 6 and 8.

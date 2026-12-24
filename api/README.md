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

Send `tool` first, then `options` (JSON, may be left out), then the files:

```bash
curl -F tool=merge-pdf -F 'options={}' -F files=@one.pdf -F files=@two.pdf localhost:8080/jobs
```

The answer has an `id` and a `token`. Every other call needs the token. It isn't a login: it only stops other people from reading the job.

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
| `merge-pdf` | 2 to 20 PDFs | none |
| `word-to-pdf` | 1 DOCX or DOC | none |
| `excel-to-pdf` | 1 XLSX or XLS | none |
| `powerpoint-to-pdf` | 1 PPTX or PPT | none |
| `pdf-to-word` | 1 PDF | none |
| `ocr-pdf` | 1 PDF | `language`: `en`, `hi` or `en+hi` (default). `output`: `pdf` (default) or `text` |

## Test the real engines

`go test ./...` skips LibreOffice and Tesseract where they aren't installed. To run those tests in the images:

```bash
CGO_ENABLED=0 go test -c -o internal/tools/tools.test ./internal/tools
```

```bash
docker run --rm --network none -v "$PWD/internal/tools:/t:ro" -w /t --entrypoint ./tools.test papertuck-office -test.v -test.run LibreOffice
```

```bash
docker run --rm --network none -v "$PWD/internal/tools:/t:ro" -w /t --entrypoint ./tools.test papertuck-ocr -test.v -test.run OCR
```

## Errors

A refused request gets problem JSON (RFC 9457) with a `code` for programs and a `detail` for people.

| Status | `code` |
|---|---|
| 400 | `invalid_form`, `unknown_tool`, `invalid_options`, `too_few_files`, `upload_stopped` |
| 404 | `job_not_found`: wrong id, wrong token, or older than 1 hour |
| 409 | `job_not_done` |
| 413 | `file_too_large`, `too_many_files`, `upload_too_large`, `field_too_large` |
| 415 | `wrong_file_type` |
| 429 | `too_many_requests`, with `Retry-After` |
| 503 | `busy` (with `Retry-After`), `unavailable` |

A job that fails later has `status: "failed"` and an `error` with a `code` and a `message`: `file_damaged`, `file_unreadable`, `file_has_password`, `no_text_found`, `text_already_there`, `too_many_pages`, `virus_found`, `took_too_long` or `processing_failed`. `file` is the number of the file, counted from 1.

## Settings

[.env.example](.env.example) lists them all. File size, file count and page limits come from `web/src/config/limits.ts`.

Before production:

- Set `TRUSTED_PROXIES`, or all visitors behind the load balancer share one rate limit.
- Set `CLAMD_ADDR`. Without it, files aren't scanned.
- Allow `GET` from the website in the bucket's CORS rules. The browser downloads results from there.
- Set `ALLOWED_ORIGINS` here, and `NEXT_PUBLIC_API_URL` when you build the website.
- Put a lifecycle rule on the bucket that deletes `jobs/` after 1 day. The worker deletes files after 1 hour, but only while one runs.
- Turn off versioning on the bucket, or deleted files stay as old versions.

More about the design: [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md), sections 6 and 8.

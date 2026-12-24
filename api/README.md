# Job service

Processes files that a browser can't handle well. `api` takes uploads and answers questions about jobs. `worker` does the work. They share Redis (queue, job state, rate limits) and S3-compatible storage (files).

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

A job that fails later has `status: "failed"` and an `error` with a `code` and a `message`: `file_damaged`, `file_has_password`, `too_many_pages`, `virus_found`, `took_too_long` or `processing_failed`. `file` is the number of the file, counted from 1.

## Settings

[.env.example](.env.example) lists them all. File size, file count and page limits come from `web/src/config/limits.ts`.

Before production:

- Set `TRUSTED_PROXIES`, or all visitors behind the load balancer share one rate limit.
- Set `CLAMD_ADDR`. Without it, files aren't scanned.
- Put a lifecycle rule on the bucket that deletes `jobs/` after 1 day. The worker deletes files after 1 hour, but only while one runs.
- Turn off versioning on the bucket, or deleted files stay as old versions.

More about the design: [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md), sections 6 and 8.

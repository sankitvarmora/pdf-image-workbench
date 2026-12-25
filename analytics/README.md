# Analytics

[Umami](https://umami.is) (MIT licence), hosted by us. It counts how the tools are used, without knowing who uses them.

## What we count

| Event | Values |
|---|---|
| Tool started | tool, size range |
| Tool finished | tool, size range, time range |
| Tool failed | tool, size range, time range, and if the person got an explanation or only "Something went wrong" |
| Tool canceled | tool, size range, time range |
| Opened next tool | from, to, and both together |

The size is that of all files together. The time is what the person waited, with the upload and the queue for tools on our server. If someone closes the tab during a job, there is a "Tool started" with no end.

`web/lib/analytics.ts` is the only code that sends events. We don't use Umami's own script, because it also sends the page, the site someone came from, the screen size and the language.

## Why there is no cookie banner

- **No cookies.** Our site and API set none, and the events are sent without any.
- **Nothing saved to recognize someone.** The browser keeps only the theme that a person picked, and large results until the tab closes. Neither is used for counting.
- **No visitor ID.** Umami normally makes one from the IP address and browser. Our events carry the same made-up values for everyone, so Umami sees one visitor and knows no country, browser or language. So ignore its numbers for visitors, visits and places.

`web/lib/cookie-free.test.ts` fails when cookies, new storage or another company's script come in. Run it before you add anything like that.

Two limits:

- As with any request, an IP address reaches the server that Umami runs on. Umami doesn't store it, but a proxy or host in front of it may write it in a log. **Turn off access logs there**, or shorten the addresses.
- When the bot check is on, uploads load Cloudflare Turnstile. Leave its [pre-clearance](https://developers.cloudflare.com/turnstile/get-started/pre-clearance/) off, because that sets a cookie.

This is how the code works, not legal advice. Ask a lawyer before launch, above all if you expect visitors from the EU or UK, where rules can also cover tracking without cookies.

## Run it on your computer

```bash
docker compose up
```

1. Open http://localhost:3001 and sign in as `admin` with the password `umami`.
2. Add a website, and copy its ID.
3. In `web/.env.local`, set `NEXT_PUBLIC_UMAMI_URL=http://localhost:3001` and `NEXT_PUBLIC_UMAMI_WEBSITE_ID` to that ID. Then restart `npm run dev`.

The events are under **Events** in Umami. Its **Properties** tab counts each value, such as the tools that failed.

## On a real server

- Change the admin password at once.
- Set `UMAMI_APP_SECRET` and `UMAMI_DB_PASSWORD` to long random values.
- Put HTTPS in front of it, and set both `NEXT_PUBLIC_UMAMI_` values when you build the site.
- After an update of Umami, use a tool, then check that **Sessions** shows no country or browser. If it does, Umami no longer accepts our made-up values: go back to the version before.

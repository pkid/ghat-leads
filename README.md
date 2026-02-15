# ghat-leads

Cloudflare Worker that captures lead emails and stores them in a Cloudflare D1 database.

## What This Service Does

- Exposes `POST /lead` for lead capture.
- Validates request JSON and email format.
- Stores unique emails in D1 with metadata (`source`, `extensionVersion`, `locale`, `timezone`, timestamps).
- Supports CORS preflight (`OPTIONS /lead`).
- Ignores duplicate emails using `INSERT OR IGNORE`.

## Stack

- Cloudflare Workers
- Cloudflare D1
- Wrangler
- Vitest (`@cloudflare/vitest-pool-workers`)

## Prerequisites

- Node.js 18+ and npm
- Cloudflare account
- Wrangler auth:

```bash
npx wrangler login
```

## Project Structure

- `src/index.js`: Worker entrypoint (configured in `wrangler.jsonc`)
- `schema.sql`: D1 schema for `leads`
- `wrangler.jsonc`: Worker + D1 binding config
- `test/index.spec.js`: test scaffold (currently not aligned with this endpoint)

## Setup

1. Install dependencies:

```bash
npm install
```

2. Create a D1 database (if you do not already have one):

```bash
npx wrangler d1 create ghat_leads
```

3. Update `d1_databases` in `wrangler.jsonc` with your database ID if needed.

4. Apply schema locally and/or remotely:

```bash
# local D1 used by wrangler dev
npx wrangler d1 execute ghat_leads --local --file=schema.sql

# remote D1 (Cloudflare)
npx wrangler d1 execute ghat_leads --remote --file=schema.sql
```

5. Start local dev server:

```bash
npm run dev
```

## API

### `POST /lead`

Request body:

```json
{
  "email": "user@example.com",
  "capturedAt": "2026-02-15T12:00:00.000Z",
  "source": "github-absolute-time-extension",
  "extensionVersion": "1.2.3",
  "locale": "en-US",
  "timezone": "America/New_York"
}
```

Only `email` is required.

Success response (`200`):

```json
{
  "ok": true,
  "changes": 1
}
```

`changes` is `0` when the email already exists (duplicate ignored).

Validation errors (`400`):

- `{"ok": false, "error": "invalid_json"}`
- `{"ok": false, "error": "invalid_email"}`

Unknown route/method returns `404 Not Found`.

## Quick Local Test

```bash
curl -i -X POST http://127.0.0.1:8787/lead \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","source":"manual-test"}'
```

## Scripts

- `npm run dev`: Start local Worker dev server (`wrangler dev`)
- `npm run deploy`: Deploy Worker (`wrangler deploy`)
- `npm test`: Run Vitest

Also useful:

```bash
npx wrangler types
```

Run `wrangler types` after changing bindings in `wrangler.jsonc`.

## Cloudflare Docs

- Workers docs: https://developers.cloudflare.com/workers/
- Wrangler config: https://developers.cloudflare.com/workers/wrangler/configuration/
- D1 docs: https://developers.cloudflare.com/d1/
- Node.js compatibility: https://developers.cloudflare.com/workers/runtime-apis/nodejs/
- Workers limits: https://developers.cloudflare.com/workers/platform/limits/
- Workers errors: https://developers.cloudflare.com/workers/observability/errors/

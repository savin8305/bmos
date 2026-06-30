# 🧠 BizMemory — Business Memory OS

Turn meeting notes, chats, and emails into tracked commitments — so a promise never slips.

A full-stack **Next.js 14** (App Router) app.

**Phase 1 (core):**
1. **Ingest** — paste meeting notes / chat / email → AI extracts every commitment.
2. **Dashboard** — track all commitments by owner, client, deadline, status, and priority.
3. **Founder Ask** — natural-language Q&A over everything ("What's overdue?", "What did Rahul promise?").

Plus an auto-generated **Morning Briefing** and **overdue auto-detection**.

**Phase 2 (scale & automation):**
4. **Gmail** — connect an inbox, auto-pull emails, extract commitments hourly.
5. **WhatsApp** — drop in exported chat .txt files (single or bulk) → commitments.
6. **Slack** — connect a workspace, monitor channels (sync + real-time webhook).
7. **Knowledge Graph** — visual map of People → Clients → Projects → Commitments, with client **risk scores** and AI **Risk Intelligence**.
8. **Settings hub** — integrations, notifications (email / WhatsApp), team, and account.
9. **Global ⌘K search**, **onboarding wizard**, and **Postgres/Supabase** for production scale.

---

## Stack

| Layer     | Choice                                                   |
| --------- | -------------------------------------------------------- |
| Framework | Next.js 14 (App Router, full-stack — no separate server) |
| Language  | TypeScript                                               |
| Styling   | Tailwind CSS + hand-rolled shadcn-style UI               |
| Database  | Prisma ORM + **PostgreSQL / Supabase**                   |
| AI        | Anthropic SDK — `claude-sonnet-4-6`                      |
| Integrations | googleapis (Gmail), @slack/web-api (Slack), Resend / Twilio / WATI (notifications) |
| Graph     | react-force-graph-2d                                     |
| Theming   | next-themes (dark / light) · cmdk (⌘K search)            |

> **Model note:** the original spec referenced `claude-sonnet-4-20250514`, which is the
> deprecated Sonnet 4 (retires 2026-06-15). This project uses the current
> **`claude-sonnet-4-6`** — same speed/quality tier, 1M context, actively supported.
> To change it, edit `MODEL` in [`lib/anthropic.ts`](lib/anthropic.ts).

---

## Setup

### 1. Prerequisites

- Node.js 18+ (tested on Node 22)
- An Anthropic API key — get one at [console.anthropic.com](https://console.anthropic.com)

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment

Secrets live in two gitignored files (see [`.env.example`](.env.example) for the full list):

- **`.env`** — `DATABASE_URL` + `DIRECT_URL` (Prisma's CLI only reads `.env`).
- **`.env.local`** — `ANTHROPIC_API_KEY` and all integration secrets (Next.js runtime).

```bash
# .env  — from Supabase → Project Settings → Database
DATABASE_URL="postgresql://postgres.REF:PASS@aws-0-REGION.pooler.supabase.com:6543/postgres?pgbouncer=true"
DIRECT_URL="postgresql://postgres.REF:PASS@aws-0-REGION.pooler.supabase.com:5432/postgres"

# .env.local
ANTHROPIC_API_KEY=sk-ant-...
```

### 4. Create the database + seed sample data

```bash
npm run db:migrate   # creates the Postgres schema (prisma migrate dev)
npm run db:seed      # inserts 5 sample commitments
npm run db:verify    # confirms every table exists
```

For an existing/production database use `npm run db:deploy` (runs committed migrations).
`npm run db:push` is also available for quick prototyping without migration files.

### 5. Run it

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). On first run (no commitments) it opens the
**onboarding wizard**; afterwards it redirects to the dashboard.

> **Local SQLite fallback:** to develop without Supabase, set `provider = "sqlite"` and
> `DATABASE_URL="file:./dev.db"` in [`prisma/schema.prisma`](prisma/schema.prisma) (drop `directUrl`),
> change `Integration.metadata` from `Json?` to `String?`, then `npm run db:push && npm run db:seed`.
> See the rollback notes at the top of the schema file.

---

## How it works

```
Paste text ──▶ POST /api/extract ──▶ Claude extracts commitments ──▶ saved to DB
                                                                          │
Dashboard ◀── GET /api/commitments ◀──────────────────────────────────────┘
   │
   ├─ Morning Briefing  ◀── GET /api/briefing   (Claude summarizes the day)
   └─ Founder Ask       ◀── POST /api/ask        (Claude answers, streamed)
```

### API routes

| Route                          | Method     | Purpose                                          |
| ------------------------------ | ---------- | ------------------------------------------------ |
| `/api/extract`                 | POST       | Extract + save commitments from raw text         |
| `/api/extract`                 | GET        | Ingestion stats (today / week / total)           |
| `/api/commitments`             | GET / POST | List all / create one (manual)                   |
| `/api/commitments/[id]`        | PATCH / DELETE | Update (status, fields) / delete             |
| `/api/ask`                     | POST       | Streamed natural-language Q&A                    |
| `/api/briefing`                | GET        | Generate the morning briefing                    |
| `/api/cron/update-overdue`     | GET / POST | Mark past-deadline open items as overdue         |
| `/api/health`                  | GET        | DB + API-key status (for uptime / smoke tests)   |

---

## Overdue auto-detection

Open commitments past their deadline are shown as **Overdue** in the UI automatically.
To also persist that status (so reports and the briefing agree), call the cron route daily:

```bash
curl -X POST http://localhost:3000/api/cron/update-overdue
```

If you set `CRON_SECRET` in `.env.local`, pass it:

```bash
curl -X POST "http://localhost:3000/api/cron/update-overdue?secret=YOUR_SECRET"
# or: -H "Authorization: Bearer YOUR_SECRET"
```

**On Vercel**, add to `vercel.json`:

```json
{ "crons": [{ "path": "/api/cron/update-overdue", "schedule": "0 6 * * *" }] }
```

(Runs every day at 06:00 UTC. Vercel Cron sends a `GET`.)

---

## Deploy to Vercel

1. Push this repo to GitHub.
2. Import it at [vercel.com/new](https://vercel.com/new).
3. Add environment variables in the Vercel dashboard:
   - `ANTHROPIC_API_KEY`
   - `DATABASE_URL` — **SQLite won't persist on Vercel's serverless filesystem**, so use a
     hosted Postgres (Supabase) for production. See below.
4. Deploy. `npm run build` runs `prisma generate` automatically.

---

## Switching from SQLite to Supabase / PostgreSQL

1. Create a project at [supabase.com](https://supabase.com) and copy its connection string.
2. In [`prisma/schema.prisma`](prisma/schema.prisma), change the datasource provider:

   ```prisma
   datasource db {
     provider = "postgresql"
     url      = env("DATABASE_URL")
   }
   ```

3. Set `DATABASE_URL` to your Postgres URL (in `.env.local` locally, and in Vercel for prod):

   ```bash
   DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/postgres?schema=public"
   ```

4. Push the schema and (optionally) seed:

   ```bash
   npm run db:push
   npm run db:seed
   ```

The schema is intentionally Postgres-compatible (no SQLite-only types), so no model changes are needed.

---

## Project structure

```
app/
  api/
    extract/route.ts          AI extraction + ingestion stats
    commitments/route.ts      list + create
    commitments/[id]/route.ts update + delete
    ask/route.ts              streamed Q&A
    briefing/route.ts         morning briefing
    cron/update-overdue/route.ts
    health/route.ts
  ingest/page.tsx             paste → extract → review
  dashboard/page.tsx          stats, filters, table, briefing
  ask/page.tsx                streaming chat
  layout.tsx / page.tsx / globals.css / providers.tsx
components/
  Sidebar, CommitmentTable, CommitmentCard, MorningBriefing,
  AddCommitmentModal, StatusBadge, PriorityBadge, ui/*
lib/
  prisma.ts  anthropic.ts  dates.ts  utils.ts  types.ts
prisma/
  schema.prisma  seed.ts
```

---

## Scripts

| Script             | Does                                            |
| ------------------ | ----------------------------------------------- |
| `npm run dev`       | Start the dev server                           |
| `npm run build`     | `prisma generate` + production build           |
| `npm start`         | Run the production build                       |
| `npm run db:migrate`| Create/apply a dev migration (`migrate dev`)   |
| `npm run db:deploy` | Apply committed migrations (production)        |
| `npm run db:push`   | Push schema without migrations (prototyping)   |
| `npm run db:seed`   | Insert sample commitments                      |
| `npm run db:verify` | Confirm all tables exist                       |
| `npm run db:reset`  | Reset the database (`migrate reset`)           |
| `npm run db:studio` | Open Prisma Studio (browse the DB)             |

---

## Notes

- The AI extraction is wrapped in try/catch end-to-end — a bad/malformed response
  never crashes the app; it surfaces a clear error with a retry.
- Without an `ANTHROPIC_API_KEY`, the dashboard and manual entry still work fully;
  only the AI features (extract / ask / briefing) report that the key is missing.
- Integrations degrade gracefully: an unconfigured/unconnected integration returns a clear
  status instead of crashing, so the app runs end-to-end before any OAuth is set up.
- Dashboard, Ingest, and Settings are responsive; the Knowledge Graph shows a list view on mobile.

---

## Phase 2 — Integrations, Graph & Automation

### Gmail
1. [console.cloud.google.com](https://console.cloud.google.com) → new project → **enable Gmail API**.
2. Create an **OAuth client (Web)**; add redirect URI `http://localhost:3000/api/auth/google/callback`.
3. Put `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` in `.env.local`.
4. In the app: **Settings → Integrations → Connect Gmail**. Then **Sync Now**, or let the hourly cron run.

Scopes: `gmail.readonly`, `userinfo.email`. Tokens (incl. refresh) are stored in the `Integration` table and refreshed automatically.

### WhatsApp
No credentials needed. Export a chat (**⋮ → More → Export chat → Without media**) and upload the `.txt`
at **/ingest/whatsapp** (single or up to 10 files; bulk shows live progress via SSE).
The parser auto-detects Android/iOS formats, strips system/media lines, and groups messages.

### Slack
1. [api.slack.com/apps](https://api.slack.com/apps) → create app → **OAuth & Permissions**.
2. Scopes: `channels:history`, `channels:read`, `users:read`, `im:history`. Redirect URI `…/api/auth/slack/callback`.
3. Put `SLACK_CLIENT_ID` / `SLACK_CLIENT_SECRET` / `SLACK_SIGNING_SECRET` in `.env.local`.
4. **Settings → Integrations → Connect Slack → Configure Channels** (toggle which to monitor).
5. (Optional, real-time) Enable **Event Subscriptions** → request URL `…/api/webhooks/slack`, subscribe to `message.channels`.

### Knowledge Graph & Risk Intelligence
- `/graph` visualizes People → Clients → Projects → Commitments. Click **Rebuild** to derive entities
  from commitments and recompute **client risk scores**.
- Risk score: `+20` per overdue commitment, `+10` per due-soon, `+5` if a client has >3 open (capped 100).
- The dashboard **Risk Intelligence** panel and `/clients` deep-dives are AI-assisted.

### Notifications
Configure any of: `RESEND_API_KEY` + `NOTIFICATION_EMAIL` (email), or `TWILIO_*` / `WATI_*` +
`NOTIFICATION_WHATSAPP` (WhatsApp). Send via `POST /api/notifications/send` `{ "type": "overdue_alert" | "morning_briefing" | "at_risk_client" }`, or the daily crons.

### Cron jobs ([`vercel.json`](vercel.json))
All `/api/cron/*` routes check `CRON_SECRET` (sent by Vercel Cron as a Bearer token).

| Schedule (UTC) | Route | Does |
| --- | --- | --- |
| `0 * * * *` | `/api/cron/gmail-sync` | Sync + process Gmail |
| `0 * * * *` | `/api/cron/slack-sync` | Sync + process monitored Slack channels |
| `0 6 * * *` | `/api/cron/update-overdue` | Mark past-deadline items overdue |
| `0 7 * * *` | `/api/cron/morning-briefing` | Send the morning briefing |
| `0 8 * * *` | `/api/cron/risk-analysis` | Recompute risk scores + alert |

### New Phase 2 API routes (summary)
`/api/auth/{google,slack}` + `/callback` · `/api/integrations/gmail/{sync,process}` ·
`/api/integrations/slack/{sync,channels,process}` · `/api/integrations/whatsapp/{upload,bulk}` ·
`/api/integrations/status` · `/api/knowledge-graph/{build,data}` · `/api/intelligence/risks` ·
`/api/clients` + `/[id]` + `/[id]/summary` · `/api/people` + `/merge` · `/api/notifications/send` ·
`/api/webhooks/slack` · `/api/data` (CSV export / delete-all).

### Security note
Emails and chats are sensitive. Raw content is never logged in production paths, the Slack webhook
verifies every request signature (HMAC, 5-min replay window), and OAuth tokens live only in the DB.

### Troubleshooting — Supabase connection resets (error 10054)
If a multi-query endpoint (e.g. the knowledge-graph build) fails with
`Server has closed the connection` / `ConnectionReset (10054)`, your `DATABASE_URL` is pointing at
Supabase's **transaction pooler** (port `6543`). That pooler recycles idle connections aggressively
and is meant for short-lived serverless invocations.

- **Long-running server** (local dev, `next start`, a Node host): use the **session pooler**
  (port `5432`) for `DATABASE_URL` — stable for multi-query requests.
- **Vercel serverless**: use the **transaction pooler** (port `6543`, `?pgbouncer=true`).

`DIRECT_URL` should always be the direct/session connection (`5432`) — Prisma uses it for migrations.

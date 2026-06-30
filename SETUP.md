# 🔌 BizMemory — Integration Setup Guide

Step-by-step setup for every external service. Do them in order; you can stop after
any step — each integration is independent and the app works without the optional ones.

---

## 0. How configuration works (read first)

- **App URL:** local dev runs at `http://localhost:3000` (`npm run dev`). All redirect URLs below use that.
- **Two secret files (both gitignored):**
  - `.env` → `DATABASE_URL`, `DIRECT_URL` (Prisma + Supabase). *(Already configured.)*
  - `.env.local` → everything else (Anthropic key + all integration secrets).
- **Restart after every change:** stop `npm run dev` (Ctrl+C) and run it again. Env vars only load at startup.
- **Where to test:** most integrations are wired through **Settings → Integrations** (`http://localhost:3000/settings?tab=integrations`).

Quick health check any time: open `http://localhost:3000/api/health` — it shows `database`, `anthropicKey`, and counts.

---

## 1. LLM provider key — REQUIRED (unlocks all AI)

Without this, extraction / Ask / Idea Simulator / risk & invoice intelligence / AI briefing all return "not configured".

The app works with **any OpenAI-compatible provider** — you don't need an Anthropic key. Pick one (free options below), grab a key, set two lines in `.env`, restart.

| Provider | `LLM_PROVIDER` | Get a free key | Notes |
| --- | --- | --- | --- |
| **Groq** | `groq` | <https://console.groq.com/keys> | Fast, generous free tier — good default |
| **Google Gemini** | `gemini` | <https://aistudio.google.com/apikey> | Biggest free output limit — best for the Idea Simulator |
| **OpenRouter** | `openrouter` | <https://openrouter.ai/keys> | Many `:free` models; daily limits |
| **Hugging Face** | `huggingface` | <https://huggingface.co/settings/tokens> | Inference Providers router; small free monthly credit |
| Together / Cerebras / Mistral | `together` / `cerebras` / `mistral` | provider site | Free tiers vary |
| Anthropic (legacy) | `anthropic` | <https://console.anthropic.com> | Still supported |

1. Create a key with your chosen provider.
2. Open `.env` and set:
   ```
   LLM_PROVIDER=groq
   LLM_API_KEY=<your key>
   ```
   Optional: `LLM_MODEL=<id>` to override the model, or `LLM_BASE_URL=<url>` for any other OpenAI-compatible endpoint.
3. Restart `npm run dev`.

**Test:** open `/ingest`, click **"Try with sample meeting notes"** → **Extract Commitments**, or open `/simulator` → **"Try a sample idea"** → **Build Digital Twin**. (`/api/health` should now show `"llm":{"configured":true,...}`.)

> The Idea Simulator generates a large JSON document per run. If a free model truncates it, switch to **Gemini** (largest free output) or set a smaller idea. Groq/Gemini both support the forced-JSON tool call the simulator uses.

---

## 2. Supabase database — ✅ ALREADY DONE

Your `.env` already points at Supabase and the schema is migrated + seeded.

- **Local/long-running server:** keep `DATABASE_URL` on the **session pooler (port 5432)** — current setting (stable).
- **Production on Vercel (serverless):** switch `DATABASE_URL` to the **transaction pooler (port 6543, `?pgbouncer=true`)**.
- `DIRECT_URL` stays on `5432` (used for migrations).

To re-apply schema on a new environment: `npm run db:deploy && npm run db:seed`.

---

## 3. Gmail (auto-extract commitments from email)

### A. Create the Google OAuth app
1. Go to <https://console.cloud.google.com> → create a project (e.g. "BizMemory").
2. **APIs & Services → Library** → search **Gmail API** → **Enable**.
3. **APIs & Services → OAuth consent screen**:
   - User type: **External** → Create.
   - Fill app name + your email. **Save and continue.**
   - **Scopes:** add `.../auth/gmail.readonly` and `.../auth/userinfo.email`. Save.
   - **Test users:** add **your own Gmail address** (important — in "testing" mode only added users can connect). Save.
4. **APIs & Services → Credentials → Create Credentials → OAuth client ID**:
   - Application type: **Web application**.
   - **Authorized redirect URI** (must match EXACTLY):
     ```
     http://localhost:3000/api/auth/google/callback
     ```
   - Create → copy the **Client ID** and **Client Secret**.

### B. Configure the app
In `.env.local`:
```
GOOGLE_CLIENT_ID=xxxxxxxx.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-xxxxxxxx
GOOGLE_REDIRECT_URI=http://localhost:3000/api/auth/google/callback
```
Restart `npm run dev`.

### C. Connect + test
1. **Settings → Integrations → Connect Gmail** → choose your Google account → allow.
2. You'll land back on Settings with Gmail showing **Connected**.
3. Click **Sync Now** → it pulls recent primary-inbox emails and extracts commitments. Check the **Dashboard**.

**Gotchas:**
- **"Access blocked: … has not completed the Google verification process / Error 403: access_denied"** → the consent screen is in **Testing** mode and the email you're signing in with is not an approved tester. Fix: Google Cloud Console → **Google Auth Platform → Audience** (or classic **APIs & Services → OAuth consent screen**) → **Test users → + Add users** → add that exact Gmail address → Save → retry. Make sure you're in the **same project** as your client ID.
- **Do NOT "Publish app"** to bypass this — `gmail.readonly` is a restricted scope, so publishing requires Google's full verification review (weeks). Stay in Testing and add test users (up to 100).
- In testing mode Google refresh tokens can expire after ~7 days; just reconnect.

---

## 4. Slack (monitor channels for commitments)

### A. Create the Slack app
1. Go to <https://api.slack.com/apps> → **Create New App → From scratch** → pick your workspace.
2. **OAuth & Permissions → Scopes → Bot Token Scopes**, add:
   ```
   channels:history   channels:read   users:read   im:history
   ```
3. **OAuth & Permissions → Redirect URLs → Add**:
   ```
   http://localhost:3000/api/auth/slack/callback
   ```
   Save URLs.
4. **Basic Information → App Credentials**: copy **Client ID**, **Client Secret**, and **Signing Secret**.

### B. Configure the app
In `.env.local`:
```
SLACK_CLIENT_ID=xxxxxxxx.xxxxxxxx
SLACK_CLIENT_SECRET=xxxxxxxx
SLACK_SIGNING_SECRET=xxxxxxxx
SLACK_REDIRECT_URI=http://localhost:3000/api/auth/slack/callback
```
Restart `npm run dev`.

### C. Connect + test
1. **Settings → Integrations → Connect Slack** → Allow.
2. Click **Configure Channels** → toggle the channels you want monitored.
3. **Invite the app to each monitored channel** in Slack: open the channel and type `/invite @YourAppName` (a bot can only read channels it has joined).
4. Click **Sync Now** → pulls recent messages and extracts commitments.

### D. (Optional) Real-time webhook
The Events API needs a **public URL** (Slack calls your server), so for local testing use a tunnel:
1. Install ngrok (<https://ngrok.com>) → run `ngrok http 3000` → copy the `https://…ngrok…` URL.
2. Slack app → **Event Subscriptions → Enable** → Request URL:
   ```
   https://YOUR-NGROK-URL/api/webhooks/slack
   ```
   (Slack will verify it instantly — our endpoint handles the handshake.)
3. **Subscribe to bot events:** add `message.channels`. Save.
Now new messages in monitored channels are extracted in real time. (In production, use your deployed domain instead of ngrok.)

---

## 5. WhatsApp — chat ingestion (NO setup needed)

This already works with zero configuration.
1. In WhatsApp, open a chat → **⋮ → More → Export chat → Without media** → save the `.txt`.
2. In the app go to **WhatsApp** (sidebar) / `http://localhost:3000/ingest/whatsapp`.
3. Drag in one or more `.txt` files → commitments are extracted and saved.

*(This is different from WhatsApp **notifications** in step 7, which send alerts OUT.)*

---

## 6. Email notifications (Resend)

1. Go to <https://resend.com> → sign up → **API Keys → Create** → copy (`re_…`).
2. (Recommended) **Domains → Add Domain** and verify it, so you can send from `you@yourdomain.com`.
   - To test fast without a domain, you can send from `onboarding@resend.dev`, but Resend will only deliver to **your own account email** in that mode.
3. In `.env.local`:
   ```
   RESEND_API_KEY=re_xxxxxxxx
   NOTIFICATION_EMAIL=you@yourcompany.com      # where alerts are sent
   RESEND_FROM=BizMemory <alerts@yourdomain.com>   # optional; defaults to onboarding@resend.dev
   ```
4. Restart `npm run dev`.

**Test:** **Settings → Notifications → Send test notification** → check the result line + your inbox.

---

## 7. WhatsApp notifications (outbound alerts) — Twilio OR WATI

Pick **one**. Twilio's sandbox is the fastest to try.

### Option A — Twilio (sandbox, quickest)
1. <https://www.twilio.com/console> → sign up.
2. **Messaging → Try it out → Send a WhatsApp message** → activate the **WhatsApp Sandbox**.
   - Note the sandbox number (usually `+14155238886`) and the **join code** (e.g. "join purple-tiger").
   - From your phone's WhatsApp, send that join code to the sandbox number (this opts your number in).
3. Copy **Account SID** and **Auth Token** from the console dashboard.
4. In `.env.local`:
   ```
   TWILIO_ACCOUNT_SID=ACxxxxxxxx
   TWILIO_AUTH_TOKEN=xxxxxxxx
   TWILIO_WHATSAPP_FROM=+14155238886        # the sandbox number (no "whatsapp:" prefix)
   NOTIFICATION_WHATSAPP=+91XXXXXXXXXX      # your phone (must have joined the sandbox)
   ```

### Option B — WATI
1. In your WATI dashboard get the **API endpoint** (e.g. `https://live-server-12345.wati.io`) and an **API key/token**.
2. In `.env.local`:
   ```
   WATI_API_KEY=xxxxxxxx
   WATI_API_ENDPOINT=https://live-server-12345.wati.io
   NOTIFICATION_WHATSAPP=91XXXXXXXXXX       # number in WATI's expected format
   ```

Restart `npm run dev`, then **Settings → Notifications → Send test notification**.

---

## 8. Scheduled jobs (production) + CRON_SECRET

Daily/hourly automation (Gmail sync, Slack sync, overdue sweep, morning briefing, risk analysis)
runs via **Vercel Cron** using [`vercel.json`](vercel.json).

1. Set a secret in `.env.local` (and in Vercel's env vars for production):
   ```
   CRON_SECRET=any-long-random-string
   ```
   When set, every `/api/cron/*` route requires it. Vercel Cron sends it automatically as a Bearer token.
2. Test a cron manually:
   ```
   curl -X POST "http://localhost:3000/api/cron/update-overdue?secret=any-long-random-string"
   ```
   (Or `-H "Authorization: Bearer any-long-random-string"`.)

Schedules (UTC) are defined in `vercel.json` and activate automatically when you deploy to Vercel.

---

## ✅ Final test checklist

| Feature | How to test |
| --- | --- |
| Database | `/api/health` → `"database":"connected"` |
| LLM provider | `/api/health` → `"llm":{"configured":true}`; `/ingest` sample extract works; `/simulator` builds a twin |
| Gmail | Settings → Connect Gmail → Sync Now → new commitments on Dashboard |
| Slack | Settings → Connect Slack → Configure Channels → invite bot → Sync Now |
| WhatsApp ingest | `/ingest/whatsapp` → upload a `.txt` export |
| Email alerts | Settings → Notifications → Send test notification |
| WhatsApp alerts | Settings → Notifications → Send test notification |
| Knowledge graph | `/graph` → Rebuild |
| Revenue | `/revenue` → Add Invoice / Import CSV |

---

### Full `.env.local` template (fill in what you use)

```
# REQUIRED — any OpenAI-compatible provider (see section 1)
LLM_PROVIDER=groq
LLM_API_KEY=
# LLM_MODEL=            # optional model override
# ANTHROPIC_API_KEY=    # legacy alternative (used if LLM_PROVIDER is blank)

# Gmail
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:3000/api/auth/google/callback

# Slack
SLACK_CLIENT_ID=
SLACK_CLIENT_SECRET=
SLACK_SIGNING_SECRET=
SLACK_REDIRECT_URI=http://localhost:3000/api/auth/slack/callback

# Email (Resend)
RESEND_API_KEY=
NOTIFICATION_EMAIL=
# RESEND_FROM=BizMemory <alerts@yourdomain.com>

# WhatsApp notifications (Twilio OR WATI)
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_WHATSAPP_FROM=
WATI_API_KEY=
WATI_API_ENDPOINT=
NOTIFICATION_WHATSAPP=

# Cron + base URL
CRON_SECRET=
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

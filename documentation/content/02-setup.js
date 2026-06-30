GROUP({
  title: "Quick Setup",
  icon: "rocket",
  pages: [
    /* ---------------------------------------------------------------- */
    {
      id: "quick-start",
      navTitle: "5-minute quick start",
      icon: "rocket",
      eyebrow: "Setup · Step 1",
      title: "The 5-minute quick start",
      subtitle:
        "From clone to a running 'business brain' on http://localhost:3000 — five commands, two config values. The app boots even before any AI key or integration is configured.",
      blocks: [
        {
          t: "callout",
          variant: "info",
          title: "Prerequisites",
          html: "Node.js 18+ (tested on Node 22) and one free LLM key. That's it — a PostgreSQL database (Supabase free tier is ideal) and a single LLM key are all BizMemory needs to run.",
        },
        {
          t: "steps",
          heading: "Five commands",
          items: [
            { title: "Install dependencies", detail: "Runs npm install; a postinstall hook runs prisma generate automatically." },
            { title: "Configure two secret files", detail: ".env holds DATABASE_URL + DIRECT_URL (Prisma CLI reads only this file). .env.local holds your LLM key and integration secrets (the Next.js runtime). Both are gitignored." },
            { title: "Build the schema", detail: "npm run db:migrate creates the Postgres schema via prisma migrate dev." },
            { title: "Seed & verify", detail: "npm run db:seed inserts five relative-dated sample commitments; npm run db:verify counts all 10 core tables and exits non-zero if any is missing." },
            { title: "Run it", detail: "npm run dev serves the app on :3000. First run (no commitments) opens the onboarding wizard; otherwise it redirects to the dashboard." },
          ],
        },
        {
          t: "code",
          title: "Terminal",
          lang: "bash",
          code:
            "# 1 · install (postinstall runs `prisma generate`)\n" +
            "npm install\n\n" +
            "# 2 · configure secrets (see the two files below)\n\n" +
            "# 3-4 · build, seed, and verify the database\n" +
            "npm run db:migrate\n" +
            "npm run db:seed\n" +
            "npm run db:verify\n\n" +
            "# 5 · run\n" +
            "npm run dev   # → http://localhost:3000",
        },
        {
          t: "code",
          title: ".env  (database only — Prisma CLI reads this)",
          lang: "bash",
          code:
            '# From Supabase → Project Settings → Database\n' +
            'DATABASE_URL="postgresql://postgres.REF:PASS@aws-0-REGION.pooler.supabase.com:5432/postgres"\n' +
            'DIRECT_URL="postgresql://postgres.REF:PASS@aws-0-REGION.pooler.supabase.com:5432/postgres"',
        },
        {
          t: "code",
          title: ".env.local  (LLM key + integration secrets — Next.js runtime)",
          lang: "bash",
          code:
            "# REQUIRED — any OpenAI-compatible provider unlocks all AI\n" +
            "LLM_PROVIDER=groq\n" +
            "LLM_API_KEY=gsk_your_key_here\n" +
            "# LLM_MODEL=          # optional model override\n" +
            "# everything else (Gmail, Slack, Resend, Twilio, CRON_SECRET) is optional",
        },
        {
          t: "callout",
          variant: "warn",
          title: "Restart after every .env change",
          html: "Environment variables load only at startup. Stop <code>npm run dev</code> (Ctrl+C) and run it again after editing either file.",
        },
        {
          t: "section",
          heading: "Confirm it's alive",
          html:
            "<p>Open <code>http://localhost:3000/api/health</code> — it returns a single status object you can use as an uptime/smoke test (HTTP 200 healthy, 503 if the DB is unreachable):</p>",
        },
        {
          t: "code",
          title: "GET /api/health",
          lang: "json",
          code:
            '{\n' +
            '  "database": "connected",\n' +
            '  "llm": { "configured": true, "provider": "groq", "model": "llama-3.3-70b-versatile" },\n' +
            '  "commitmentCount": 5\n' +
            '}',
        },
        {
          t: "callout",
          variant: "success",
          html: "Then open <code>/ingest</code> → <strong>Try with sample meeting notes</strong> → <strong>Extract Commitments</strong>, or <code>/simulator</code> → <strong>Build Digital Twin</strong> to see the AI working end to end.",
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: "llm-providers",
      navTitle: "Choose an LLM",
      icon: "sparkles",
      eyebrow: "Setup · Step 2",
      title: "Choosing an LLM provider",
      subtitle:
        "One key unlocks every AI feature. BizMemory speaks the OpenAI-compatible protocol, so it works with nine preset providers — or any custom endpoint — and you can switch with two env lines.",
      blocks: [
        {
          t: "diagram",
          name: "providers",
          caption: "Set LLM_PROVIDER + LLM_API_KEY, or paste just a key and let its prefix infer the provider",
        },
        {
          t: "table",
          heading: "Preset providers",
          headers: ["Provider", "LLM_PROVIDER", "Get a free key", "Notes"],
          rows: [
            ["Groq", "<code>groq</code>", "console.groq.com/keys", "Default · fast · generous free tier · output capped ~8k"],
            ["Google Gemini", "<code>gemini</code>", "aistudio.google.com/apikey", "Largest free output (65,536 tokens) — best for the Idea Simulator"],
            ["OpenRouter", "<code>openrouter</code>", "openrouter.ai/keys", "Many <code>:free</code> models with daily limits"],
            ["Hugging Face", "<code>huggingface</code>", "huggingface.co/settings/tokens", "Inference router · small monthly free credit"],
            ["Together / Cerebras / Mistral", "<code>together</code> / <code>cerebras</code> / <code>mistral</code>", "provider site", "Free tiers vary"],
            ["OpenAI", "<code>openai</code>", "platform.openai.com", "Paid"],
            ["Anthropic", "<code>anthropic</code>", "console.anthropic.com", "Legacy default (claude-sonnet-4-6)"],
          ],
        },
        {
          t: "section",
          heading: "Key-prefix auto-detection",
          html:
            "<p>If you set only <code>LLM_API_KEY</code> with no provider, BizMemory infers the provider from the key's prefix — so it just works:</p>" +
            "<ul>" +
            "<li><code>gsk_</code> → Groq · <code>sk-ant-</code> → Anthropic · <code>AIza</code> → Gemini</li>" +
            "<li><code>sk-or-</code> → OpenRouter · <code>hf_</code> → Hugging Face · <code>csk-</code> → Cerebras · <code>sk-</code> → OpenAI</li>" +
            "</ul>",
        },
        {
          t: "code",
          title: "Optional overrides in .env.local",
          lang: "bash",
          code:
            "LLM_PROVIDER=gemini\n" +
            "LLM_API_KEY=AIza...\n" +
            "LLM_MODEL=gemini-2.5-flash          # override the default model\n" +
            "# LLM_BASE_URL=https://your-endpoint/v1   # any OpenAI-compatible server",
        },
        {
          t: "callout",
          variant: "tip",
          title: "Which to pick?",
          html: "<strong>Groq</strong> is the fast, free default for everyday extraction, Ask and briefings. If the <a href='#/simulator'>Idea Simulator</a>'s large JSON gets truncated on a free model, switch to <strong>Gemini</strong> — its 65,536-token output ceiling handles the big document. No code changes either way.",
        },
        {
          t: "callout",
          variant: "info",
          html: "No key at all? The app still boots and the dashboard, manual entry and integrations all work. AI features (extract, Ask, briefing, Idea Simulator, risk/invoice intelligence) return a clear 'not configured' message — and the morning briefing falls back to a deterministic, code-computed version.",
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: "database",
      navTitle: "Database",
      icon: "database",
      eyebrow: "Setup · Step 3",
      title: "Database setup (Supabase / PostgreSQL)",
      subtitle:
        "Prisma targets PostgreSQL and the schema is Postgres-native. You provide two connection URLs; pooler choice matters and is the #1 source of confusing errors.",
      blocks: [
        {
          t: "section",
          heading: "Two URLs, two jobs",
          html:
            "<p>In <code>.env</code> you set <code>DATABASE_URL</code> (the app's runtime connection) and <code>DIRECT_URL</code> (used by Prisma for migrations — always the direct/session connection on port 5432).</p>",
        },
        {
          t: "table",
          heading: "Pooler choice by deployment",
          headers: ["Running where", "DATABASE_URL should use", "Why"],
          rows: [
            ["Local dev / <code>next start</code> / a Node host", "Session pooler — port <code>5432</code>", "Stable for the multi-query requests a long-running server makes"],
            ["Vercel serverless", "Transaction pooler — port <code>6543</code>, <code>?pgbouncer=true</code>", "Built for short-lived serverless invocations"],
          ],
        },
        {
          t: "callout",
          variant: "danger",
          title: "Error 10054 / 'Server has closed the connection'?",
          html: "That's a pooler mismatch. A long-running server pointed at the <em>transaction</em> pooler (6543) gets idle connections recycled aggressively, breaking multi-query endpoints like the knowledge-graph build. Use the <strong>session pooler (5432)</strong> for local/long-running servers. <code>DIRECT_URL</code> must always be the direct connection (5432).",
        },
        {
          t: "table",
          heading: "Database scripts (package.json)",
          headers: ["Script", "Does"],
          rows: [
            ["<code>npm run db:migrate</code>", "Create/apply a dev migration (<code>prisma migrate dev</code>) — first local setup"],
            ["<code>npm run db:deploy</code>", "Apply committed migrations on an existing/production database"],
            ["<code>npm run db:push</code>", "Push schema without migration files (fast prototyping)"],
            ["<code>npm run db:seed</code>", "Insert 5 relative-dated sample commitments (idempotent — clears Commitment + IngestLog first)"],
            ["<code>npm run db:verify</code>", "Count rows in all 10 core tables; exit non-zero if any is missing"],
            ["<code>npm run db:studio</code>", "Open Prisma Studio to browse the database"],
            ["<code>npm run db:reset</code>", "Reset the database (<code>prisma migrate reset</code>)"],
          ],
        },
        {
          t: "section",
          heading: "Fresh environment",
          html: "<p>To stand up the schema on a brand-new database (e.g. production), run:</p>",
        },
        {
          t: "code",
          title: "Bootstrap a new database",
          lang: "bash",
          code: "npm run db:deploy   # apply committed migrations\nnpm run db:seed     # optional: 5 sample commitments",
        },
        {
          t: "callout",
          variant: "tip",
          title: "Local SQLite fallback",
          html: "To develop without Supabase, set <code>provider = \"sqlite\"</code> and <code>DATABASE_URL=\"file:./dev.db\"</code> in <code>prisma/schema.prisma</code> (drop <code>directUrl</code>), change <code>Integration.metadata</code> from <code>Json?</code> to <code>String?</code>, then <code>npm run db:push &amp;&amp; npm run db:seed</code>. Note: SQLite won't persist on Vercel's serverless filesystem — use hosted Postgres for production.",
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: "verify-deploy",
      navTitle: "Verify & deploy",
      icon: "check",
      eyebrow: "Setup · Step 4",
      title: "Verify, automate & deploy",
      subtitle:
        "A single health endpoint for smoke tests, seven scheduled cron jobs for automation, and a standard Vercel + Supabase deploy.",
      blocks: [
        {
          t: "table",
          heading: "Verification checklist",
          headers: ["Feature", "How to test"],
          rows: [
            ["Database", "<code>/api/health</code> → <code>\"database\":\"connected\"</code>"],
            ["LLM provider", "<code>/api/health</code> → <code>\"llm\":{\"configured\":true}</code>; <code>/ingest</code> sample extract works; <code>/simulator</code> builds a twin"],
            ["Gmail", "Settings → Connect Gmail → Sync Now → new commitments on the Dashboard"],
            ["Slack", "Settings → Connect Slack → Configure Channels → invite bot → Sync Now"],
            ["WhatsApp ingest", "<code>/ingest/whatsapp</code> → upload a <code>.txt</code> export"],
            ["Email / WhatsApp alerts", "Settings → Notifications → Send test notification"],
            ["Knowledge graph", "<code>/graph</code> → Rebuild"],
            ["Revenue", "<code>/revenue</code> → Add Invoice / Import CSV"],
          ],
        },
        {
          t: "section",
          heading: "Scheduled automation (Vercel Cron)",
          html:
            "<p>Recurring jobs are defined in <code>vercel.json</code> and activate automatically on deploy. Every <code>/api/cron/*</code> route checks <code>CRON_SECRET</code>; when set, requests must carry it (Vercel Cron sends it as a Bearer token). In production a missing secret makes the routes <strong>fail closed</strong> (401). All schedules are UTC.</p>",
        },
        {
          t: "table",
          headers: ["Schedule (UTC)", "Route", "Does"],
          rows: [
            ["<code>0 * * * *</code>", "/api/cron/gmail-sync", "Sync + process Gmail (hourly)"],
            ["<code>0 * * * *</code>", "/api/cron/slack-sync", "Sync + process monitored Slack channels (hourly)"],
            ["<code>0 6 * * *</code>", "/api/cron/update-overdue", "Mark past-deadline open items overdue"],
            ["<code>0 7 * * *</code>", "/api/cron/morning-briefing", "Send the morning briefing"],
            ["<code>0 8 * * *</code>", "/api/cron/risk-analysis", "Recompute client risk scores + alert"],
            ["<code>0 0 * * *</code>", "/api/cron/analytics-snapshot", "Daily analytics snapshot"],
            ["<code>0 8 * * 1</code>", "/api/cron/ai-insights", "Weekly AI insights (Mondays)"],
          ],
        },
        {
          t: "code",
          title: "Trigger a cron by hand (local)",
          lang: "bash",
          code:
            'curl -X POST "http://localhost:3000/api/cron/update-overdue?secret=YOUR_SECRET"\n' +
            '# or:  -H "Authorization: Bearer YOUR_SECRET"',
        },
        {
          t: "steps",
          heading: "Deploy to Vercel + Supabase",
          items: [
            { title: "Push to GitHub", detail: "Import the repo at vercel.com/new. The build command prisma generate && next build runs automatically." },
            { title: "Add environment variables", detail: "LLM_PROVIDER + LLM_API_KEY (or ANTHROPIC_API_KEY), DATABASE_URL (switched to the transaction pooler 6543, ?pgbouncer=true) and DIRECT_URL." },
            { title: "Add secrets & app URL", detail: "Set CRON_SECRET (so crons are protected and actually run), NEXT_PUBLIC_APP_URL to your domain (used to build OAuth redirect URIs), and any integration secrets you use." },
            { title: "Deploy & bootstrap", detail: "Deploy; on a fresh database run npm run db:deploy && npm run db:seed. Update the Google/Slack redirect URIs to your production domain." },
          ],
        },
        {
          t: "callout",
          variant: "warn",
          html: "SQLite won't persist on Vercel's serverless filesystem, so production must use hosted Postgres (Supabase). Without <code>CRON_SECRET</code> set in production, the cron routes fail closed and your syncs/briefings silently stop — set it.",
        },
      ],
    },
  ],
});

GROUP({
  title: "Operations & Value",
  icon: "wallet",
  pages: [
    /* ---------------------------------------------------------------- */
    {
      id: "security",
      navTitle: "Security & Multi-Tenancy",
      icon: "lock",
      eyebrow: "Operations",
      title: "Security, Multi-Tenancy & Trust Posture",
      subtitle:
        "BizMemory processes a company's most sensitive material — emails, chats, calls. So trust is engineered into the data layer itself, not bolted on.",
      blocks: [
        {
          t: "section",
          heading: "Tenant isolation enforced in the data layer, not per query",
          html:
            "<p>The heart of the model is <code>lib/tenant.ts</code>, a Prisma <code>$extends</code> interceptor wrapping every operation on the <strong>22 tenant-owned models</strong>. For list/aggregate/updateMany it transparently ANDs the caller's <code>where</code> with <code>{ businessId }</code>; for creates it stamps the active businessId onto new rows. Because this lives in the data layer, a developer can write <code>prisma.commitment.findMany()</code> anywhere and it's automatically constrained to the current tenant — <strong>there is no per-query filter to forget</strong>, which is the usual source of cross-tenant leaks.</p>",
        },
        {
          t: "callout",
          variant: "info",
          title: "The honest residual gap — and how it's covered",
          html: "The interceptor intentionally does <em>not</em> scope single-record-by-id operations (because cuids are unguessable), and this is documented openly in the file header rather than hidden. To close it, <code>ownsRecord(row)</code> is used across the <code>[id]</code> route handlers: fetch the row, check <code>row.businessId === currentBusinessId()</code>, return 404 on mismatch.",
        },
        {
          t: "section",
          heading: "Zero-dependency, edge-verified authentication",
          html:
            "<p><code>lib/auth.ts</code> implements the whole auth stack with no external libraries. Passwords use Node's built-in <strong>scrypt</strong> (16-byte salt, 64-byte hash) with a constant-time compare. Sessions are stateless, JWT-shaped tokens — a base64url payload plus an HMAC-SHA256 signature — in an httpOnly, SameSite=Lax cookie (Secure in production, 30-day TTL). The same secret is re-implemented in <code>middleware.ts</code> with Web Crypto so the signature is verified <strong>at the edge on every request</strong>, before any protected code runs. In production the app refuses to boot with a weak or missing AUTH_SECRET.</p>",
        },
        {
          t: "section",
          heading: "A tamper-evident, attributed audit trail",
          html:
            "<p>A second Prisma interceptor auto-captures before/after JSON for five audited models on every write, attributing each change to a user, AI agent, system, or integration via <code>AsyncLocalStorage</code> — even when the calling code forgets to log. Every entry records who, what, when, why, and whether an approval gated it. Browse and export it at <code>/settings/audit-log</code>.</p>",
        },
        {
          t: "section",
          heading: "Background jobs & inbound integrations: gated and fail-closed",
          html:
            "<p>Cron endpoints require <code>CRON_SECRET</code> (Bearer header or query param); in production a missing secret is treated as unauthorized and the routes fail closed (401). Inbound webhooks are signature-verified — the Slack webhook recomputes the v0 HMAC over <code>v0:timestamp:rawBody</code>, compares in constant time, and rejects requests older than 5 minutes — then resolves the owning tenant and ingests inside <code>runWithBusiness</code>, so inbound data lands in the correct, isolated tenant.</p>",
        },
        {
          t: "stats",
          items: [
            { value: "22", label: "Auto-scoped models", note: "constrained to the active business" },
            { value: "30 days", label: "Session lifetime", note: "HMAC-signed httpOnly cookie" },
            { value: "≥32 chars", label: "Required AUTH_SECRET", note: "app refuses to boot otherwise (prod)" },
            { value: "0", label: "New auth dependencies", note: "scrypt, HMAC, Web Crypto are built-in" },
          ],
        },
        {
          t: "cards",
          cols: 2,
          items: [
            { icon: "shield", accent: "teal", title: "Where it's most effective", detail: "SMEs needing real data separation without a security team; handing the product to a board or auditor who asks 'who can see what, and who did what'; environments where AI agents take consequential actions." },
            { icon: "lock", accent: "emerald", title: "Business value", detail: "Prevents the single most damaging SaaS failure — one customer seeing another's data — by enforcing isolation in the data layer, and turns 'trust us with your emails' into a defensible, audited claim." },
          ],
        },
        {
          t: "callout",
          variant: "warn",
          title: "Production checklist",
          html: "Set <code>AUTH_SECRET</code> (32+ random chars), <code>CRON_SECRET</code>, and <code>SLACK_SIGNING_SECRET</code> as environment variables. The app refuses to boot with a weak AUTH_SECRET, and crons fail closed without CRON_SECRET — both are intentional: a missing secret should <em>block</em>, not expose.",
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: "value-roi",
      navTitle: "Business Value & ROI",
      icon: "wallet",
      eyebrow: "The business case",
      title: "Business Value & ROI",
      subtitle:
        "The case rests on one expensive truth: promises are the real currency of a small business, and they slip every day. Here's how BizMemory converts that loss into value.",
      blocks: [
        {
          t: "splitDiagram",
          name: "riskGauge",
          flip: true,
          caption: "Entry price ₹2,999/mo vs one ₹3.2L lost deal — break-even on a single saved promise",
          heading: "The asymmetry that makes the case",
          html:
            "<p>The ROI logic is deliberately lopsided and easy for an owner to run themselves: the entry plan is <strong>₹2,999/mo</strong>, while a single forgotten promise in the product's own worked example costs <strong>₹3.2L</strong> — a deal lost over one unwritten 'quote by Friday'. Preventing one such miss pays back years of subscription. The trial removes adoption friction entirely: 14 days, no credit card, and you can extract real commitments before you ever pay.</p>",
        },
        {
          t: "section",
          heading: "How each pillar converts pain into value",
          html:
            "<p>Twelve integrated services compound on one data layer rather than ten stitched-together tools — so value is traceable feature-by-feature, not a vague claim:</p>",
        },
        {
          t: "frows",
          items: [
            { icon: "inbox", title: "Capture", detail: "Every promise from notes, email, chat, calls and meetings — extracted, owned, tracked to done. Eliminates the silent dropped promise." },
            { icon: "trending", title: "Foresight", detail: "Business health, churn risk, deadline-miss risk and revenue forecast — catching trouble 2–6 weeks early." },
            { icon: "smile", title: "Relationship", detail: "A warmth score per account flags clients going cold 2–3 weeks before they churn, with the reason and the next move." },
            { icon: "wallet", title: "Cash", detail: "Probability-weighted collections and a 13-week projection — and exactly who to chase first — so a shortfall is spotted weeks early." },
            { icon: "shield", title: "Trust", detail: "Confidence scoring, approvals and a full audit trail so AI earns autonomy, never assumes it — making automation safe to adopt." },
          ],
        },
        {
          t: "section",
          heading: "Quantified impact",
          html:
            "<p>The figures below mix grounded mechanisms with illustrative marketing. They're labelled honestly so you present positioning as positioning, not as measured customer outcomes.</p>",
        },
        {
          t: "stats",
          items: [
            { value: "₹2,999/mo", label: "Entry plan (Starter)", note: "Pro ₹7,999 · Trial ₹0 · Enterprise custom" },
            { value: "₹3.2L", label: "Cost of one forgotten promise", note: "illustrative worked example — pays back years" },
            { value: "2–3 weeks", label: "Churn caught early", note: "relationship/tone signals before complaint" },
            { value: "63M+", label: "Addressable MSMEs", note: "market sizing on the About page" },
          ],
        },
        {
          t: "table",
          heading: "Where it's most effective",
          headers: ["Dimension", "Best fit"],
          rows: [
            ["Company size", "5–50 person, founder-led teams where one person is the bottleneck"],
            ["Geography / mode", "India-based, WhatsApp-first, Android-phone, rupee-denominated, Hindi-capable"],
            ["Situation", "Truth smeared across 5 channels with no single source of truth; no sales-ops team"],
            ["Industries", "Agencies, consulting, B2B sales, manufacturing, logistics, construction"],
          ],
        },
        {
          t: "callout",
          variant: "info",
          title: "Be honest about the numbers",
          html: "Headline counts (200+ founders, ₹4Cr+ tracked, 30s, 63M+) are illustrative marketing figures hard-coded in the landing/about pages, not live database metrics. The strongest, most defensible argument is the <strong>asymmetry</strong>: ₹2,999/mo entry vs the ₹3.2L single-deal loss in the product's own example. Exit is clean too — CSV export anytime and full data deletion from Settings lower the buying risk.",
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: "faq",
      navTitle: "Troubleshooting & FAQ",
      icon: "info",
      eyebrow: "Reference",
      title: "Troubleshooting & FAQ",
      subtitle:
        "The gotchas that trip people up most, and quick answers to the questions that come up most often.",
      blocks: [
        {
          t: "accordion",
          heading: "Setup & configuration",
          items: [
            { q: "I get 'Server has closed the connection' / ConnectionReset (10054).", a: "A Supabase pooler mismatch. Long-running servers (local dev, <code>next start</code>) must use the <strong>session pooler (port 5432)</strong>; Vercel serverless uses the <strong>transaction pooler (6543, ?pgbouncer=true)</strong>. <code>DIRECT_URL</code> must always be the direct connection (5432)." },
            { q: "My .env changes aren't taking effect.", a: "Environment variables load only at startup. Stop <code>npm run dev</code> (Ctrl+C) and run it again after any change to <code>.env</code> or <code>.env.local</code>." },
            { q: "Do I have to use Anthropic?", a: "No. BizMemory speaks the OpenAI-compatible protocol and ships nine presets (Groq, Gemini, OpenRouter, Hugging Face, Together, Cerebras, Mistral, OpenAI, Anthropic) plus any custom endpoint. Set <code>LLM_PROVIDER</code> + <code>LLM_API_KEY</code>, or paste just a key and let its prefix infer the provider." },
            { q: "Can I run it with no AI key at all?", a: "Yes. The app boots and the dashboard, manual entry and integrations all work. AI features return a clear 'not configured' message, and the morning briefing falls back to a deterministic, code-computed version." },
          ],
        },
        {
          t: "accordion",
          heading: "Integrations",
          items: [
            { q: "Gmail: 'Access blocked / Error 403: access_denied'.", a: "Your OAuth consent screen is in Testing mode and the email you're signing in with isn't an approved tester. In Google Cloud Console → OAuth consent screen → Test users, add that exact Gmail address. Don't 'Publish app' — <code>gmail.readonly</code> is a restricted scope requiring weeks-long verification; stay in Testing (up to 100 testers)." },
            { q: "Slack connected but nothing is being captured.", a: "Two things: open <strong>Configure Channels</strong> and toggle specific channels on (connecting alone captures nothing), and <strong>invite the bot</strong> to each monitored channel (<code>/invite @YourApp</code>) — a bot only reads channels it has joined." },
            { q: "Does WhatsApp need any API keys?", a: "No. Export a chat 'Without media' as <code>.txt</code> and upload it at <code>/ingest/whatsapp</code> (max 10MB, up to 10 files in bulk). Outbound WhatsApp <em>alerts</em> are separate and use Twilio or WATI." },
            { q: "My morning briefing / syncs stopped in production.", a: "Set <code>CRON_SECRET</code> in your Vercel environment. Without it, the cron routes fail closed (401) and silently stop — that's intentional fail-safe behaviour." },
          ],
        },
        {
          t: "accordion",
          heading: "Using the product",
          items: [
            { q: "My extractions keep landing in the Review Queue.", a: "They're scoring below the 80 auto-verify threshold. Write notes with <strong>who, what, and by-when</strong> ('Rahul will send the proposal to Acme by Thursday'), use explicit dates over 'ASAP', and add your team as Person records first — an exact owner match is worth 25 points vs 10 for an unknown name." },
            { q: "An agent won't execute even though I approved it.", a: "The <code>assertApprovalChecked</code> gate blocks execution unless the request is <code>approved</code>/<code>auto_approved</code> and hasn't already run. If an action failed after approval, the approval stays and the error lands in <code>executionResult</code> — re-trigger it rather than re-creating the request." },
            { q: "Why won't anything auto-approve even though I lowered the slider?", a: "There's a hard global floor: auto-approval requires confidence ≥ 90 (<code>Math.max(90, minConfidence)</code>) unless you set the action to 'Always auto-approve'. Treat 90 as the real minimum." },
            { q: "The Idea Simulator's output gets cut off.", a: "A free model truncated the large JSON. Switch to <code>LLM_PROVIDER=gemini</code> — its 65,536-token output ceiling handles the full digital twin. Or click 'See a finished example' to explore one with zero API calls." },
            { q: "My knowledge-graph risk scores look stale.", a: "Risk only refreshes when the graph rebuilds. Leave <code>/graph</code> on 'Live' (it rebuilds every 60s) or click 'Rebuild' before a review so the dashboard reflects today's overdue work." },
            { q: "How do I unlock the advanced modules sooner?", a: "Reach the 'Established' tier: 8 commitments OR 3 clients OR 1 invoice OR 2 meetings. Or click 'Show all features (+N)' at the bottom of the sidebar to reveal everything immediately — connecting an integration alone won't raise your tier." },
          ],
        },
        {
          t: "callout",
          variant: "tip",
          title: "Best single health check",
          html: "Open <code>/api/health</code> anytime — it returns DB status, the resolved LLM provider + model, and your commitment count, with HTTP 200/503 for uptime and deploy smoke tests.",
        },
        {
          t: "callout",
          variant: "success",
          title: "That's the whole system",
          html: "You've covered what BizMemory is, how to set it up, the full tutorial, every module, and the operational and business case. Jump back to <a href='#/welcome'>Welcome</a> anytime, or use ⌘K to search.",
        },
      ],
    },
  ],
});

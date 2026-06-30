GROUP({
  title: "Module Reference · Operator Suite",
  icon: "command",
  pages: [
    /* ---------------------------------------------------------------- */
    {
      id: "operator-relationships",
      navTitle: "Relationships · Playbooks · Alignment",
      icon: "users",
      eyebrow: "Module Reference · Operator Suite",
      title: "Relationships, Playbooks & Alignment",
      subtitle:
        "Three live-computed cockpits: which clients are going cold, which conditions deserve a one-click proposed action, and whether your active work is actually moving the things that matter.",
      blocks: [
        {
          t: "prose",
          html:
            "<p>Three modules built on one principle: derive everything live from data you already have (clients, commitments, invoices, projects) with <strong>no new database tables</strong>. They cover the three blind spots an operator faces daily — relationships, repeatable execution, and strategic focus.</p>",
        },
        {
          t: "section",
          heading: "Relationship Intelligence — a warmth thermometer per account",
          html:
            "<p><code>getRelationshipData()</code> builds an AccountCard per client by reconstructing every interaction timestamp it can infer (commitment created/updated dates, invoice issue/paid/follow-up dates) — no manual logging. A <strong>warmth score (0–100)</strong> starts at 100 and is penalised for silence (−10 to −65 by days since touch), overdue commitments (−5 each, capped −20) and stored risk (−0.2×), with a cadence boost up to +20. Each account gets a temperature (warm ≥66, cooling ≥40, cold below), a trend, plain-English signals, and a concrete next step — sorted coldest-first.</p>",
        },
        {
          t: "section",
          heading: "Playbooks — conditions become proposed (never auto-fired) actions",
          html:
            "<p>Four deterministic scanners turn live conditions into matches with a confidence score and a ready-to-send payload. Crucially, <strong>nothing executes automatically</strong>: 'Propose all' calls <code>createApprovalRequest()</code> for each match, so every proposal flows through the governance Approval Inbox.</p>",
        },
        {
          t: "table",
          headers: ["Playbook", "Trigger", "Drafts"],
          rows: [
            ["Overdue invoice follow-up", "invoices unpaid 7+ days past due", "a payment reminder email (confidence scales with days overdue)"],
            ["Cold account check-in", "cold/cooling accounts silent 21+ days, not churned", "a re-engagement email (confidence = 100 − warmth)"],
            ["Stale commitment nudge", "overdue, or open 10+ days with no deadline", "a follow-up task"],
            ["Due-today reminder", "open commitments due today", "a WhatsApp reminder to the owner"],
          ],
        },
        {
          t: "section",
          heading: "Strategic Alignment — are we moving what matters?",
          html:
            "<p><code>lib/alignment.ts</code> treats each non-completed Project as a strategic objective and derives progress (done ÷ total), open/overdue counts, distinct owners, revenue tied, and momentum (last-30-day activity vs the prior 30). It assigns a health rating — <strong>at_risk / watch / on_track</strong> — writes a one-line insight, and sorts most-at-risk first then by revenue tied, so the dollars and the danger rise to the top.</p>",
        },
        {
          t: "stats",
          items: [
            { value: "4", label: "Playbooks", note: "collections · relationships · delivery · reminders" },
            { value: "0–100", label: "Warmth scale", note: "warm ≥66 · cooling ≥40 · cold below" },
            { value: "21+ days", label: "Cold check-in", note: "silence before outreach is proposed" },
            { value: "0", label: "New DB tables", note: "all three compute live" },
          ],
        },
        {
          t: "cards",
          cols: 2,
          items: [
            { icon: "smile", accent: "teal", title: "Where it's most effective", detail: "An account manager juggling many clients who needs an early-warning list of relationships going quiet; weekly leadership reviews; teams that want automation but cannot risk auto-sending." },
            { icon: "wallet", accent: "emerald", title: "Business value", detail: "Prevents silent churn, accelerates cash collection, and keeps strategy honest by exposing at-risk objectives and the revenue tied to them — with zero adoption cost and zero drift." },
          ],
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: "operator-recall",
      navTitle: "Recall · Cashflow · Mission Control",
      icon: "command",
      eyebrow: "Module Reference · Operator Suite",
      title: "Recall, Cashflow & Mission Control",
      subtitle:
        "The single-pane-of-glass layer: an ask-anything memory, a 13-week cash radar, and one command pane that tells you exactly what needs attention now.",
      blocks: [
        {
          t: "section",
          heading: "Recall — one search bar over the entire business memory",
          html:
            "<p>Recall searches across <strong>seven entity types</strong> at once — commitments, meetings, clients, projects, invoices, email threads and Slack messages. It tokenizes your question, scores every record by keyword frequency (weighting title hits 3× over body), and breaks ties by recency. Each source is fetched inside a <code>safe()</code> wrapper, so a missing table quietly returns nothing instead of failing the search. It returns the top 30 hits with snippets and deep links; when an AI provider is configured it synthesizes a concise answer from the top 12 with inline [1][2] citations, instructed to use only the supplied context.</p>",
        },
        {
          t: "section",
          heading: "Cashflow & Runway — a 13-week probability-weighted radar",
          html:
            "<p>Cashflow pulls every open invoice, assigns each a collection probability (0.85 not-yet-due → 0.20 beyond 90 days, reduced for riskier clients), places its weighted value in the week it's expected to land, and overlays a weekly operating burn (defaulting to ~80% of average monthly collections) to produce a cumulative cash curve across a fixed 13-week horizon. Enter your cash balance to get a <strong>runway</strong> (the week cash crosses zero) plus worst (55% of expected), expected and best scenarios.</p>",
        },
        {
          t: "section",
          heading: "Revenue & Collections — the invoice engine behind it",
          html:
            "<p>The <code>/revenue</code> page scores every open invoice 0–100 for collection risk with a transparent rubric (+90 if 60+ days overdue, +10 if the client paid late before, +10 if amount > ₹1L, −10 for a reliable payer), persisted on each load. For invoices scoring ≥60 an AI advisor drafts urgency, a suggested action and a ready-to-send message. Flexible CSV import aliases loosely-named columns, previews rows with error flags, and upserts by invoice number.</p>",
        },
        {
          t: "splitDiagram",
          name: "architecture",
          flip: true,
          caption: "Five engines fuse into one OS health score and a severity-ranked attention feed",
          heading: "Mission Control — the single command surface",
          html:
            "<p>Mission Control calls five sub-engines — predictions, relationships, alignment, cashflow and playbooks — each wrapped so one failure never blanks the page, and blends the strongest signals into one <strong>OS health score</strong> (Thriving ≥75, Steady ≥55, Strained ≥35, Critical below). It renders a health gauge, a module status board, data-coverage diagnostics that name your gaps ('No invoices — cashflow insights unavailable'), and a <strong>severity-ranked 'what needs attention' feed</strong> where every row deep-links to its source module. Auto-refreshes every 60 seconds.</p>",
        },
        {
          t: "stats",
          items: [
            { value: "13 weeks", label: "Cash horizon", note: "curve, runway, scenarios" },
            { value: "7", label: "Recall entity types", note: "top 30 hits, top 12 cited" },
            { value: "≥60", label: "High-risk invoice", note: "triggers AI collection strategy" },
            { value: "60s", label: "Mission Control refresh", note: "live operations radar" },
          ],
        },
        {
          t: "cards",
          cols: 2,
          items: [
            { icon: "search", accent: "teal", title: "Where it's most effective", detail: "An operator running the whole company from a few screens; recovering 'what exactly did we commit, and when?' fast; cash-tight businesses needing a week-by-week view; efficient receivables chasing." },
            { icon: "wallet", accent: "emerald", title: "Business value", detail: "Eliminates 'where did we say that?' time-loss, protects cash by turning outstanding invoices into a forward 13-week curve and explicit runway number, and triages five engines in one glance." },
          ],
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: "operator-pulse",
      navTitle: "Pulse · Tone · Load · Analytics",
      icon: "activity",
      eyebrow: "Module Reference · Operator Suite",
      title: "Pulse, Tone Radar, Team Load & Analytics",
      subtitle:
        "Four dashboards that read the same data four ways — what changed, how clients feel, who's drowning, and where the trend lines point.",
      blocks: [
        {
          t: "section",
          heading: "Pulse — the period-over-period heartbeat",
          html:
            "<p>Where every other screen shows a snapshot, Pulse shows the <strong>delta</strong>. It compares the last N days against the preceding N (togglable 7/14/30) across seven metrics — new commitments, completed, newly overdue, cash collected, invoiced, new clients, meetings — each with absolute and percent change and a good/bad flag ('newly overdue' inverted so 'up' is red). A deterministic momentum score rolls these into <strong>Accelerating / Steady / Slowing</strong>, with a change feed split into Wins and Concerns and a one-line narrative. No LLM, no stored table.</p>",
        },
        {
          t: "section",
          heading: "Tone Radar — sentiment & escalation before the numbers move",
          html:
            "<p>A built-in lexicon classifies terms as negative, positive, or urgency markers, scoring each message −100…+100 (positives ×1.0, negatives ×1.3, urgency ×0.4) and bucketing it into positive / neutral / concerned / frustrated. It pulls from four sources — emails, Slack, meeting summaries, and commitment source quotes — and rolls each client up to an average tone, mood and trend. An <strong>Escalation watch</strong> surfaces clients trending concerned/frustrated with the worst sample quote as evidence. AI is optional (a one-sentence 'what they're worried about' summary); the lexicon scoring works with no key.</p>",
        },
        {
          t: "section",
          heading: "Team Load — capacity, burnout & rebalancing",
          html:
            "<p>Team Load models each person against a baseline (8 weighted items = 100%). Weighted load counts each open item once, +1.5× for overdue, +0.5× for high-priority, +0.5× for due-this-week — so the same task count reads heavier when late or urgent. Load maps to Overloaded (≥110%) / Busy / Balanced / Light, with High/Medium burnout flags. A team-wide <strong>Balance index</strong> (100 − std-dev of loads) shows fairness at a glance, and deterministic <strong>rebalancing suggestions</strong> move the most-moveable items to the lightest owner — preferring a receiver who already serves that client, so context is preserved.</p>",
        },
        {
          t: "section",
          heading: "Analytics — trends, AI insights & exportable reports",
          html:
            "<p>A period selector drives KPI cards (completion rate vs prior period, avg resolution days, collection rate, avg client risk) and six charts (created-vs-completed, invoiced-vs-collected, team performance, client-health scatter, source pie, overdue-aging). <strong>AI Insights</strong> asks the LLM for a weekly read — headline, 0–100 score, what's improving/declining, anomalies, top recommendation — always returning 200 even with no key. A 3-step <strong>Report Builder</strong> exports five report types to CSV or server-rendered PDF, and a daily cron writes an <strong>AnalyticsSnapshot</strong> so historical trends survive even as live records change.</p>",
        },
        {
          t: "callout",
          variant: "tip",
          title: "One data spine, four lenses",
          html: "All four views read the same underlying records, so there's nothing to sync — the moment a meeting is ingested or an invoice is paid, all four reflect it. Deterministic math handles counting and trend detection; the LLM is reserved only for the two places judgment helps (summarizing a concern, writing the weekly narrative).",
        },
        {
          t: "stats",
          items: [
            { value: "7", label: "Pulse metrics", note: "period-over-period deltas" },
            { value: "−100…+100", label: "Tone scale", note: "from a weighted lexicon" },
            { value: "8 items", label: "Load baseline", note: "= 100% capacity, weighted" },
            { value: "5", label: "Report types", note: "CSV or PDF export" },
          ],
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: "integrations",
      navTitle: "Integrations & Notifications",
      icon: "plug",
      eyebrow: "Module Reference",
      title: "Integrations & Notifications",
      subtitle:
        "The connective tissue between your messy channels and the commitment-tracking brain. Plug in Gmail, Slack, Outlook and WhatsApp once; get nudged by email or WhatsApp before anything slips.",
      blocks: [
        {
          t: "diagram",
          name: "integrations",
          caption: "Four connectors → OAuth/verify → noise filter → AI extractor → outbound alerts",
        },
        {
          t: "section",
          heading: "One Integration table, many providers, full tenant isolation",
          html:
            "<p>Every connector stores its credentials and sync state in a single Prisma <strong>Integration</strong> model keyed by <code>[businessId, type]</code> — accessToken, refreshToken, expiresAt, and a JSON metadata blob (connected address, monitored channels, last-sync, counters). Because tokens are scoped per business, a multi-tenant deployment lets each company connect its own accounts with no cross-contamination, and the tenant interceptor AND-s <code>businessId</code> into every read.</p>",
        },
        {
          t: "table",
          heading: "The four connectors",
          headers: ["Connector", "Auth", "Notes"],
          rows: [
            ["Gmail / Google", "OAuth (offline)", "One consent covers Gmail, Calendar, Drive, Meet; tokens auto-refresh and re-persist. Pulls primary inbox, last 30 days, skips newsletters/no-reply."],
            ["Slack", "OAuth + Events webhook", "Channel-by-channel opt-in; polling sync + a signature-verified real-time webhook (5-min replay window)."],
            ["Outlook / Microsoft 365", "OAuth (Graph)", "One consent for Mail, Calendar, Teams; dependency-free fetch client; real-time via Graph change subscriptions."],
            ["WhatsApp", "Manual upload (no token)", "Export a .txt chat and drop it; bulk up to 10 files with live SSE progress."],
          ],
        },
        {
          t: "section",
          heading: "Outbound notifications",
          html:
            "<p><code>lib/notify.ts</code> delivers via email (Resend) and WhatsApp (Twilio or WATI). <code>dispatch()</code> fans a subject+text to whichever channels are configured. Three composers build content from live data: the morning briefing, an overdue-commitments alert, and an at-risk-clients warning (riskScore ≥ 60). These fire from Vercel cron jobs and a 'Send test notification' button. Separately, an in-app Notification model surfaces derived alerts (overdue, due-today, needs-review, at-risk, pending-approvals) in the header bell, recomputed live.</p>",
        },
        {
          t: "callout",
          variant: "info",
          title: "Security by default",
          html: "The Slack webhook recomputes the v0 HMAC-SHA256 signature, rejects requests older than 5 minutes, and uses constant-time comparison before ingesting anything — then resolves the owning tenant by <code>team_id</code> and runs ingestion inside that business context. Cron routes fail closed in production without <code>CRON_SECRET</code>.",
        },
        {
          t: "stats",
          items: [
            { value: "4", label: "Connectors", note: "Gmail · Slack · Outlook · WhatsApp" },
            { value: "5 min", label: "Webhook replay window", note: "older requests rejected" },
            { value: "30 days", label: "Email lookback", note: "primary/inbox mail" },
            { value: "≥60", label: "At-risk alert threshold", note: "proactive churn warning" },
          ],
        },
        {
          t: "cards",
          cols: 2,
          items: [
            { icon: "message", accent: "teal", title: "Where it's most effective", detail: "Firms where promises arrive scattered across Gmail, Slack and a WhatsApp group; teams on Microsoft 365 wanting one sign-in; operations that live in WhatsApp; multi-tenant setups needing strict isolation." },
            { icon: "bolt", accent: "emerald", title: "Business value", detail: "Stops dropped promises by auto-scanning every inbound message, saves daily triage with hourly syncs and a 07:00 briefing, and meets people where they work with WhatsApp/email alerts." },
          ],
        },
      ],
    },
  ],
});

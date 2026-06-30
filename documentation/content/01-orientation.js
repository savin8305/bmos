GROUP({
  title: "Orientation",
  icon: "sparkles",
  pages: [
    /* ---------------------------------------------------------------- */
    {
      id: "welcome",
      navTitle: "Welcome",
      icon: "home",
      eyebrow: "Business Memory OS",
      title: "BizMemory — your company's second brain",
      subtitle:
        "The complete, visual guide to Business Memory OS: what it is, how to set it up in five minutes, a full hands-on tutorial, and a deep reference for all 18 intelligence modules.",
      blocks: [
        {
          t: "hero",
          diagram: "hero",
          heading: "Never lose a commitment, a client, or a key person again.",
          text:
            "BizMemory reads the everyday firehose of your meetings, chats and emails and turns it into one accountable, intelligent system — tracked promises, a living knowledge graph, foresight that warns you weeks early, and governed AI that proposes actions you approve.",
          cta: [
            { label: "Quick setup (5 min)", href: "#/quick-start", primary: true },
            { label: "Take the tutorial", href: "#/tutorial-onboarding" },
          ],
        },
        {
          t: "prose",
          html:
            "<p><strong>Most software remembers your data. BizMemory remembers how your business actually runs — and what it's about to do next.</strong> It's a single full-stack Next.js&nbsp;14 application that captures from the channels you already use (no migration, no data-entry project), extracts every promise the moment it's made, and layers intelligence on top: a knowledge graph, predictions, a continuity brain, and AI action-agents that always ask before they act.</p>",
        },
        {
          t: "stats",
          items: [
            { value: "18", label: "Intelligence modules", note: "one brain, not 10 stitched-together tools" },
            { value: "5+", label: "Channels unified", note: "Gmail · WhatsApp · Slack · Outlook · meetings" },
            { value: "30s", label: "To your first AI briefing", note: "from paste to plan" },
            { value: "0", label: "Cost to start", note: "runs on free LLM tiers" },
          ],
        },
        { t: "section", heading: "How to read this documentation", html: "" },
        {
          t: "cards",
          cols: 3,
          items: [
            { icon: "rocket", accent: "teal", title: "1 · Get it running", detail: "Install, point it at a database and an LLM key, seed sample data, and open it in your browser — about five minutes.", tagline: "→ Quick Setup" },
            { icon: "book", accent: "violet", title: "2 · Learn by doing", detail: "An eight-part guided tutorial walks you from onboarding through capture, the graph, the review queue, agents, and foresight.", tagline: "→ Complete Tutorial" },
            { icon: "layers", accent: "amber", title: "3 · Go deep", detail: "A full reference for every module: what it does, the exact algorithms, where it's most effective, and the business value.", tagline: "→ Module Reference" },
          ],
        },
        {
          t: "callout",
          variant: "tip",
          title: "New here?",
          html: "Read the next four pages in order — <a href='#/what-is-it'>What It Is</a>, <a href='#/the-problem'>The Problem</a>, <a href='#/how-it-works'>How It Works</a>, and <a href='#/architecture'>Architecture</a> — for the full picture in about ten minutes. Then jump to setup or the tutorial.",
        },
        {
          t: "frows",
          items: [
            { icon: "inbox", title: "Capture", detail: "Meeting notes, WhatsApp, Gmail, Slack, Outlook and call transcripts flow in and become structured commitments." },
            { icon: "network", title: "Understand", detail: "A self-rebuilding knowledge graph connects people, clients and projects, and scores client risk live." },
            { icon: "shield", title: "Trust", detail: "Every AI extraction earns a transparent 0–100 confidence score; anything unsure waits for a human." },
            { icon: "bot", title: "Act", detail: "Five governed agents draft the next right action — and never touch the outside world without your sign-off." },
            { icon: "trending", title: "Predict", detail: "Deterministic foresight flags churn, missed deadlines and cash crunches two-to-six weeks early." },
            { icon: "key", title: "Protect", detail: "A continuity brain measures key-person risk so knowledge never walks out the door." },
          ],
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: "what-is-it",
      navTitle: "What it is",
      icon: "brain",
      eyebrow: "The core idea",
      title: "What is Business Memory OS?",
      subtitle:
        "A business operating system that gives a small company a shared memory — capturing from how you already work instead of forcing you into yet another tool.",
      blocks: [
        {
          t: "splitDiagram",
          name: "loop",
          caption: "Capture → Understand → Act → Predict → Protect — a self-reinforcing loop on one data layer",
          heading: "Memory, not data-entry",
          html:
            "<p>The founding insight is simple: a small company's most valuable assets aren't in any tool. They're <strong>promises</strong> — a deadline agreed on a call, an invoice that needs a nudge, a quote owed 'by Friday'. These live in people's heads until they quietly fall through, expensively.</p>" +
            "<p>BizMemory's answer is to give your business a brain: a shared memory that ingests your existing communication exhaust (calls, chat, email) and turns it into one accountable system that never forgets a promise. Capture happens automatically — <strong>no migration, no setup project</strong>.</p>",
        },
        {
          t: "section",
          heading: "Four product principles",
          html:
            "<p>Everything in the system follows four stated principles. They're worth internalising, because they explain why the product behaves the way it does.</p>",
        },
        {
          t: "cards",
          cols: 2,
          items: [
            { icon: "brain", accent: "teal", title: "Memory over data-entry", detail: "Ingest the communication you already produce; never make a human re-type what was already said." },
            { icon: "target", accent: "violet", title: "Consequence, not vanity metrics", detail: "Don't report 'a rep talked 68% of the time'. Report which promise is overdue and what it costs." },
            { icon: "users", accent: "amber", title: "Built for the founder", detail: "One buyer, one brain, no sales-ops team required to get value on day one." },
            { icon: "shield", accent: "emerald", title: "Trust by design", detail: "AI earns autonomy, never assumes it — confidence scores, approvals, and a full audit trail wrap everything." },
          ],
        },
        {
          t: "section",
          heading: "The five layers (plus one)",
          html:
            "<p>The product is a stack of layers that compound on the same data. Each layer only works because the one beneath it is trustworthy — which is why <em>trust</em> sits before <em>autonomy</em>.</p>",
        },
        {
          t: "frows",
          items: [
            { icon: "inbox", title: "Layer 1 — Capture", detail: "Gmail, WhatsApp, Slack, Outlook, calls and meeting transcripts flow in: five-plus channels, one brain." },
            { icon: "list", title: "Layer 2 — Commitment Tracker", detail: "Every promise by owner, client, deadline, priority and status — with overdue auto-detection. The source of truth." },
            { icon: "network", title: "Layer 3 — Knowledge Graph", detail: "People → Clients → Projects → Commitments with live risk rings, recomputed as data lands." },
            { icon: "message", title: "Layer 4 — AI Chief of Staff", detail: "A daily briefing of what's urgent, who's blocked, what to chase — the whole business in 15 seconds." },
            { icon: "trending", title: "Layer 5 — Predictive Intelligence", detail: "Churn signatures, deadline-miss prediction, revenue forecast and early warnings projected from your own past." },
            { icon: "shield", title: "Cross-cutting — Governance & Trust", detail: "Confidence scoring, human approvals and a tamper-evident audit trail around every AI action." },
          ],
        },
        {
          t: "section",
          heading: "The feature map at a glance",
          html:
            "<p>Eighteen intelligence modules ship in total; twelve are surfaced as headline services. They all read the same underlying data, so insight compounds rather than fragmenting across disconnected apps.</p>",
        },
        {
          t: "table",
          headers: ["Module", "What it gives you"],
          rows: [
            ["Commitment Tracking", "Every promise extracted, owned and tracked to done."],
            ["Sales Call Intelligence", "Calls become commitment events with sentiment, objections and deal timelines."],
            ["Predictive Intelligence", "Business health, churn risk, deadline-miss risk and revenue forecasts, computed live."],
            ["Relationship Intelligence", "A warmth score per account that flags clients going cold before they churn."],
            ["Tone Radar", "Reads the emotional layer of communications to catch frustration early."],
            ["Cashflow & Runway", "Probability-weighted collections and a 13-week cash projection with scenarios."],
            ["Team Load", "Who's overloaded, where the deadline crunch is, how to rebalance."],
            ["Knowledge Graph", "A NotebookLM-style map of people, clients and projects you can chat with."],
            ["Agents & Playbooks", "Conditions become proposed actions that flow through human approval."],
            ["Governance & Compliance", "Confidence scoring, approvals and a full audit trail for every AI action."],
            ["Meeting Intelligence", "Transcripts in; summaries, decisions and tracked commitments out."],
            ["Recall", "Ask anything across every meeting, message, invoice and commitment, with citations."],
          ],
        },
        {
          t: "callout",
          variant: "info",
          html: "The marketing figures you'll see in the app (200+ founders, ₹4Cr+ tracked) are illustrative positioning copy in the page components, not live database metrics. This documentation is careful to separate <em>mechanism</em> (real, in the code) from <em>marketing</em> (illustrative).",
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: "the-problem",
      navTitle: "The problem",
      icon: "alert",
      eyebrow: "Why it exists",
      title: "The problem it solves",
      subtitle:
        "Promises are the real currency of a small business — and they slip every day, quietly and expensively. Here are the six costed pains BizMemory was built to kill.",
      blocks: [
        {
          t: "prose",
          html:
            "<p>In a 5–50 person, founder-led company, the most valuable knowledge lives in one person's head and in scattered threads. When it falls through, you find out only after the client is already upset. The product's marketing centerpiece makes this concrete with six real, rupee-denominated pains — each paired with the exact feature that fixes it.</p>",
        },
        {
          t: "cards",
          cols: 2,
          items: [
            { icon: "message", accent: "rose", title: "Forgotten promises", detail: "A 'revised quote by Friday' said on a call, never written down. Friday passes; the client signs with a competitor. In the worked example, a ₹3.2L deal lost over one forgotten line.", tagline: "Fix → 0 promises slip through the cracks" },
            { icon: "brain", accent: "rose", title: "It's all in your head", detail: "The founder is the bottleneck. Take a three-day break and deliverables stall, clients go unanswered, a vendor payment is missed.", tagline: "Fix → step away without it breaking" },
            { icon: "trending", accent: "rose", title: "Clients go cold silently", detail: "Replies slow, tone cools, the last invoice sits unpaid. Three weeks later they 'pause the engagement' — and you never saw it building.", tagline: "Fix → churn caught 2–3 weeks early" },
            { icon: "layers", accent: "rose", title: "Work scattered across apps", detail: "A decision on Slack, a deliverable on WhatsApp, an invoice in email. No single place tells the whole story of one client.", tagline: "Fix → 5 channels → 1 brain" },
            { icon: "wallet", accent: "rose", title: "Cash surprises", detail: "Invoices quietly go overdue while vendor payments come due. The squeeze only lands at month-end.", tagline: "Fix → see your runway weeks ahead" },
            { icon: "users", accent: "rose", title: "No accountability", detail: "Two people each assume the other owns onboarding, so it doesn't happen — and the client's first impression is silence.", tagline: "Fix → everyone knows what they own" },
          ],
        },
        {
          t: "splitDiagram",
          name: "riskGauge",
          flip: true,
          caption: "A client's risk score climbs as promises slip — surfaced before the relationship is lost",
          heading: "The asymmetry that makes the case",
          html:
            "<p>The ROI argument is deliberately lopsided and easy for an owner to run themselves. The entry plan is <strong>₹2,999/mo</strong>; a single forgotten promise in the product's own example costs <strong>₹3.2L</strong>. Preventing one lost deal pays for years of subscription.</p>" +
            "<p>This is why the product frames itself as <strong>consequence analysis, not call analysis</strong>: 'Don't tell me talk-ratio. Tell me which promise is overdue and what it costs.'</p>",
        },
        {
          t: "callout",
          variant: "success",
          title: "The promise on the other side",
          html: "Every pain above maps to a concrete mechanism later in this guide. The point of the whole system is to convert these silent, expensive failures into surfaced, owned, on-time work.",
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: "how-it-works",
      navTitle: "How it works",
      icon: "flow",
      eyebrow: "The pipeline",
      title: "How it works",
      subtitle:
        "Every feature in BizMemory is a variation on the same five-stage pipeline: capture → extract → score & store → intelligence → act. Understand this once and the whole product makes sense.",
      blocks: [
        {
          t: "diagram",
          name: "pipeline",
          caption: "Raw text in from any channel → an LLM extracts structured commitments → scored, stored, and ready for intelligence",
        },
        {
          t: "steps",
          heading: "The five stages",
          items: [
            { title: "Capture", detail: "Raw text arrives from many sources — pasted notes, Gmail, Slack, WhatsApp exports, Outlook, meeting transcripts and sales calls. Each capture writes an IngestLog and is treated as 'a source of commitments'." },
            { title: "Extract", detail: "An LLM reads the text with a source-tuned prompt and returns a strict JSON array of commitments — owner, task, client, project, deadline, priority, confidence, and the exact source quote. Resilient parsing survives a chatty model." },
            { title: "Score & store", detail: "A deterministic confidence engine scores each item 0–100 across four explainable factors. The Commitment is written, plus a canonical AIOutput trust record (score, factor breakdown, verification status). Duplicates are skipped by normalized owner+task." },
            { title: "Intelligence", detail: "On top of the stored, trusted records, the system computes the knowledge graph, client risk, predictions, analytics and the morning briefing — live, on demand, from the canonical tables." },
            { title: "Act", detail: "Agents propose governed actions that must pass an approval gate and are recorded in the audit trail before anything reaches the outside world. Trust is scored, explained, and gated — an AI can never silently act on a low-confidence inference." },
          ],
        },
        {
          t: "splitDiagram",
          name: "confidence",
          caption: "An extraction's confidence routes it: high → auto-applied, low → the Review Queue",
          heading: "Trust before autonomy",
          html:
            "<p>The most important idea in the whole system: a commitment travelling the pipeline pauses at a <strong>confidence meter</strong>. Score ≥ 80 and it's auto-verified and flows through. Below 50 and it detours to a human Review Queue before any agent or briefing is allowed to act on it.</p>" +
            "<p>The score is <strong>deterministic</strong> — the same input always scores the same, with no extra LLM call — so the breakdown can be shown to a human and the AI can't argue with itself. You'll meet this engine again in the <a href='#/trust-layer'>Trust Layer</a> reference.</p>",
        },
        {
          t: "callout",
          variant: "tip",
          title: "Why everything is computed live",
          html: "Most intelligence (graph, predictions, analytics, continuity) is computed on demand from the canonical tables rather than precomputed into separate stores. That keeps the data model simple, never lets a view drift out of sync, and means new insight modules ship without migrations.",
        },
        {
          t: "section",
          heading: "Graceful degradation everywhere",
          html:
            "<p>The system is engineered to never go dark. No LLM key configured? The app still boots, manual entry works, and AI routes return a clear 'not configured' message instead of crashing. The morning briefing even falls back to a deterministic, code-computed version. An unconnected integration returns a clean status, not an error. You can stand up the UI first and add keys later.</p>",
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: "architecture",
      navTitle: "Architecture",
      icon: "layers",
      eyebrow: "Under the hood",
      title: "Architecture & the layers of intelligence",
      subtitle:
        "One Next.js codebase that serves the marketing site, the product UI, and ~120 API routes — with any LLM plugged in behind a single adapter, and tenant isolation plus audit baked into the data layer itself.",
      blocks: [
        {
          t: "diagram",
          name: "architecture",
          caption: "Five layers, each depending on the one below — interface, intelligence, trust, capture, data",
        },
        {
          t: "section",
          heading: "One app, three jobs",
          html:
            "<p>The entire product is a single <strong>Next.js 14 App Router</strong> application (React 18, TypeScript 5). It plays three roles at once — the public marketing site, the signed-in product UI, and the backend API — all colocated under <code>app/</code>. UI pages live at <code>app/&lt;route&gt;/page.tsx</code>; the backend is ~120 route handlers under <code>app/api/**/route.ts</code>. There is no separate backend service to run.</p>" +
            "<ul>" +
            "<li><code>components/layout/AppChrome.tsx</code> is the chrome switch: marketing and <code>/login</code>, <code>/signup</code> render bare; everything else gets the sidebar + header product frame.</li>" +
            "<li>Build is <code>prisma generate &amp;&amp; next build</code>; a <code>postinstall</code> hook regenerates the Prisma client so deploys never ship a stale schema.</li>" +
            "</ul>",
        },
        {
          t: "splitDiagram",
          name: "providers",
          caption: "Any OpenAI-compatible provider behind one adapter — no vendor lock-in",
          heading: "Provider-agnostic AI",
          html:
            "<p>Every AI call goes through one narrow <code>LLMClient</code> interface that drives either the native Anthropic SDK or an Anthropic-shaped adapter over any OpenAI-compatible endpoint. <strong>Switching models is a two-line env change, not a rewrite.</strong></p>" +
            "<p>Eight presets ship — Groq, Gemini, OpenRouter, Hugging Face, Together, Cerebras, Mistral, OpenAI — plus any custom base URL. Set <code>LLM_PROVIDER</code> + <code>LLM_API_KEY</code>, or just paste a key and let its prefix infer the provider (<code>gsk_</code> → Groq, <code>sk-ant-</code> → Anthropic, <code>AIza</code> → Gemini…).</p>",
        },
        {
          t: "splitDiagram",
          name: "dataModel",
          flip: true,
          caption: "~33 Prisma models across six domains, most tenant-scoped",
          heading: "The data layer + two interceptors",
          html:
            "<p>Persistence is <strong>Prisma 6 over PostgreSQL</strong> (designed for Supabase: a pooled URL for the app, a direct URL for migrations). The single exported client is wrapped in two <code>$extends</code> interceptors:</p>" +
            "<ul>" +
            "<li>A <strong>tenant interceptor</strong> auto-scopes ~22 models to the active business — ANDing <code>businessId</code> onto reads and stamping it onto writes — so no query can forget to filter.</li>" +
            "<li>An <strong>audit interceptor</strong> auto-captures before/after state for five core models on every write, attributing each change to a human, AI agent, system, or integration.</li>" +
            "</ul>" +
            "<p>Both run via <code>AsyncLocalStorage</code> with zero per-route wiring. Always import from <code>lib/prisma.ts</code> — the un-extended base client bypasses isolation and audit.</p>",
        },
        {
          t: "section",
          heading: "The four layers of intelligence",
          html:
            "<p>Conceptually the system stacks four intelligence layers, each depending on the one below — which is why the same architecture can be drawn as concentric rings. The design principle throughout: <strong>an AI can never silently act on a low-confidence inference. Trust is scored, explained, and gated.</strong></p>",
        },
        {
          t: "table",
          headers: ["Layer", "What it does", "Key mechanism"],
          rows: [
            ["1 · Capture & Extract", "Messy text becomes structured Commitments and records.", "Source-tuned LLM prompts + resilient JSON parsing"],
            ["2 · Trust", "Every extraction scored 0–100 and gated.", "Deterministic four-factor confidence engine (80 / 50 thresholds)"],
            ["3 · Foresight", "Graph, risk, predictions and briefings over trusted records.", "Live computation from canonical tables"],
            ["4 · Governed Action", "Agents propose; humans (or policy) approve; actions execute.", "ApprovalRequest + assertApprovalChecked + audit trail"],
          ],
        },
        {
          t: "stats",
          items: [
            { value: "8", label: "LLM providers + custom", note: "switch with 2 env lines" },
            { value: "33", label: "Prisma models", note: "across 6 domains, ~731-line schema" },
            { value: "22", label: "Tenant-scoped models", note: "auto-filtered by the interceptor" },
            { value: "0–100", label: "Confidence range", note: "thresholds at 80 / 50" },
          ],
        },
        {
          t: "section",
          heading: "Edge auth, plans, and the UI shell",
          html:
            "<p><code>middleware.ts</code> protects the app at the edge: it verifies an HMAC-signed session cookie using Web Crypto, redirecting unauthenticated page requests to <code>/login</code> and returning 401 for API requests, while leaving the marketing site, auth, health, cron and webhook routes public. Feature access is plan-gated centrally (trial → starter → pro → enterprise), and the sidebar uses <strong>progressive disclosure</strong> — modules reveal as the account matures, with a 'Show all features' override. Zero-bloat dependencies: recharts for charts, react-force-graph-2d for the graph, @react-pdf/renderer for exports, chrono-node for dates, SWR for fetching.</p>",
        },
        {
          t: "callout",
          variant: "tip",
          html: "For cron jobs and seeders that must cross tenants, wrap work in <code>runAsSystem()</code>; to act as one tenant, use <code>runWithBusiness(businessId, fn)</code>. The <code>[id]</code> routes aren't auto-scoped (they query by unguessable cuid) — they enforce ownership with <code>ownsRecord(row)</code> and 404 on mismatch.",
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: "who-its-for",
      navTitle: "Who it's for",
      icon: "target",
      eyebrow: "Best-fit",
      title: "Where it's most effective",
      subtitle:
        "BizMemory is deliberately scoped — and that focus is itself part of the value. It's built for founder-led teams of 5–50 people, not US enterprise.",
      blocks: [
        {
          t: "cards",
          cols: 3,
          items: [
            { icon: "users", accent: "teal", title: "Company size", detail: "5–50 person, founder-led teams where one person is the bottleneck and the company's memory." },
            { icon: "message", accent: "violet", title: "How they work", detail: "WhatsApp-first, Android-phone reality, rupee-denominated deals, Hindi-capable — built for India's SMEs." },
            { icon: "rocket", accent: "amber", title: "The situation", detail: "Truth smeared across Gmail, WhatsApp, Slack, calls and meetings, with no single source of truth — and no sales-ops team to fix it." },
          ],
        },
        {
          t: "section",
          heading: "Industries where the generic engine gains a deep module",
          html:
            "<p>The product is <strong>generic by default, with deep modules for the industries that need them</strong>. The same core commitment-and-foresight value applies everywhere, with vertical context bolted on where it matters.</p>",
        },
        {
          t: "frows",
          items: [
            { icon: "sparkles", title: "Agencies", detail: "Never miss a client deliverable; relationship-warmth churn warnings on recurring accounts." },
            { icon: "message", title: "Consulting & Services", detail: "Advisory talk becomes tracked actions; relationship health surfaces cooling clients." },
            { icon: "trending", title: "B2B Sales Teams", detail: "Call intelligence, deal timelines and rep coaching — positioned as 'the Gong alternative built for India'." },
            { icon: "factory", title: "Manufacturing", detail: "Material orders and supplier delays tied directly to the client promises they endanger." },
            { icon: "bot", title: "Logistics", detail: "Fleet status, delivery trips and automatic delay detection from everyday messages." },
            { icon: "layers", title: "Construction", detail: "Site updates captured over WhatsApp, live progress tracking, and weather-impact flags." },
          ],
        },
        {
          t: "splitDiagram",
          name: "integrations",
          caption: "Conversations flow in from everywhere; commitments flow out to one place",
          heading: "The differentiator",
          html:
            "<p>The sharpest line in the product's story: <em>Gong tells you a rep talked 68% of the time. BizMemory tells you that Priya promised a proposal by Thursday, it's two days overdue, the client has ₹3.2L pending, and churn probability just crossed 70%.</em></p>" +
            "<p>That's <strong>consequence analysis, not call analysis</strong> — and for an SME with no analytics team, it's the difference between a dashboard nobody reads and an alert that saves an account.</p>",
        },
        {
          t: "callout",
          variant: "info",
          title: "Honest scoping",
          html: "If you're a large enterprise looking for deep call analytics, seat-based SSO and a dedicated implementation team, this isn't built for you — and it says so. Its whole economics depend on the buyer and the user being the same person.",
        },
      ],
    },
  ],
});

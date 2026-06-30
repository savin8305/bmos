GROUP({
  title: "Complete Tutorial",
  icon: "book",
  pages: [
    /* ---------------------------------------------------------------- */
    {
      id: "tutorial-onboarding",
      navTitle: "1 · First run",
      icon: "rocket",
      eyebrow: "Tutorial · Part 1",
      title: "First run: onboarding & the Command Center",
      subtitle:
        "BizMemory hides most of its power until you have data that makes it useful. Your first minute takes you from signup to your first extracted commitments.",
      blocks: [
        {
          t: "splitDiagram",
          name: "loop",
          flip: true,
          heading: "The four-step wizard",
          caption: "Business → Connect → First import → Done",
          html:
            "<p>On first run (no commitments) the app opens a focused, full-screen wizard at <code>/onboarding</code> before the OS chrome appears:</p>" +
            "<ul>" +
            "<li><strong>Business</strong> — your business name and type (IT Services, Agency, Consulting, Other).</li>" +
            "<li><strong>Connect</strong> — optional one-click Gmail or Slack OAuth, with a prominent 'Skip for now'.</li>" +
            "<li><strong>First import</strong> — the magic moment: paste meeting notes (or click 'Use sample notes') and the system extracts commitments, returning a live count.</li>" +
            "<li><strong>Done</strong> — 'We extracted N commitments' → routes you to the dashboard.</li>" +
            "</ul>",
        },
        {
          t: "callout",
          variant: "tip",
          title: "Fastest path",
          html: "Click <strong>Use sample notes</strong> then <strong>Extract</strong> — the built-in example contains four named promises ('Rahul will send the revised proposal by Thursday'…) so you instantly satisfy the first activation step and seed your dashboard.",
        },
        {
          t: "section",
          heading: "Progressive disclosure: the app grows with you",
          html:
            "<p>Every sidebar item carries a tier. A live <strong>activation engine</strong> counts your real data and places your account in one of three stages — and only reveals the modules you've earned:</p>",
        },
        {
          t: "table",
          headers: ["Tier", "Stage", "Unlocks when", "Reveals"],
          rows: [
            ["0", "Getting started", "always", "Command Center, Dashboard, Ingest, capture, Ask AI, Settings"],
            ["1", "Finding your rhythm", "any commitment / meeting / client exists", "Mission Control, Meetings, Clients, Knowledge Graph, Revenue, Analytics, Review Queue"],
            ["2", "Established", "≥8 commitments OR ≥3 clients OR ≥1 invoice OR ≥2 meetings", "Predictions, Relationships, Cashflow, Continuity, Agents, Governance, and the full suite"],
          ],
        },
        {
          t: "callout",
          variant: "info",
          html: "Hiding is never blocking. A single <strong>'Show all features (+N)'</strong> toggle at the bottom of the sidebar reveals everything instantly, and your current page always stays visible even if it's above your tier. Connecting an integration deliberately does <em>not</em> raise your tier — only real captured data does.",
        },
        {
          t: "section",
          heading: "Make the Command Center your home",
          html:
            "<p>Use <code>/command-center</code> (Tier 0) as your daily start page. It adapts to your data: a fresh account sees the Getting Started checklist; everyone else gets a <strong>Status Hero</strong> tinted by your data — red if anything's overdue, amber if due today, green if neither — four live counters, today's priorities (overdue first), a 'Needs your decision' rail for pending agent proposals, live alerts, and quick actions.</p>",
        },
        {
          t: "frows",
          items: [
            { icon: "check", title: "Step 1 · Capture", detail: "Paste a call note at /ingest — done when commitments > 0." },
            { icon: "list", title: "Step 2 · Track", detail: "Reach 3 tracked commitments — done at commitments ≥ 3." },
            { icon: "plug", title: "Step 3 · Connect", detail: "Link Gmail/WhatsApp/Slack at Settings → Integrations." },
            { icon: "users", title: "Step 4 · Clients", detail: "Add clients at /clients." },
            { icon: "calendar", title: "Step 5 · Meeting", detail: "Capture a transcript at /meetings." },
          ],
        },
        {
          t: "callout",
          variant: "success",
          html: "The checklist ticks itself off from real data — there's nothing to manually mark done. After the first three steps it shrinks to a slim progress strip; once all five are complete it disappears entirely.",
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: "tutorial-capture",
      navTitle: "2 · Capture commitments",
      icon: "inbox",
      eyebrow: "Tutorial · Part 2",
      title: "Capture your first commitments",
      subtitle:
        "Turn any meeting note, chat or email into a tracked list of who promised what, to whom, and by when — in one paste.",
      blocks: [
        {
          t: "steps",
          heading: "Extract from pasted text",
          items: [
            { title: "Open Extract Commitments", detail: "Click Ingest (/ingest) in the sidebar." },
            { title: "Pick a source tab", detail: "Meeting Notes, Email Thread, WhatsApp / Chat, or Manual Entry — this sets how the AI reads the text (e.g. 'Email Thread' tells it to ignore signatures and footers)." },
            { title: "Paste your raw text", detail: "Or click 'Try with sample meeting notes' to see it work instantly." },
            { title: "Click Extract Commitments", detail: "The AI returns each promise as an editable card: owner, task, client, project, deadline, priority." },
            { title: "Review & fix inline", detail: "Correct any field, or click the trash icon to drop a card that isn't a real commitment. Edits PATCH only the rows you touched." },
            { title: "Save & view on Dashboard", detail: "Persist your edits and jump to the live commitment list." },
          ],
        },
        {
          t: "callout",
          variant: "tip",
          title: "Write for high confidence",
          html: "Include <strong>who, what, and by-when</strong>. 'Rahul will send the proposal to Acme by Thursday' scores far higher than a vague 'follow up on proposal'. Explicit dates ('June 30') earn full marks; 'ASAP' and 'soon' are treated as vague. Add your team as <em>Person</em> records first — an exact owner match is worth 25 points vs 10 for an unknown name.",
        },
        {
          t: "section",
          heading: "Import a WhatsApp chat",
          html:
            "<p>Go to <code>/ingest/whatsapp</code>, export the chat as <strong>'Without media'</strong> from WhatsApp, and drag in up to 10 <code>.txt</code> files (max 10MB each). The hardened parser auto-detects Android vs iOS, strips system notices and media placeholders, and chunks long chats into overlapping windows so nothing on a boundary is lost — bulk uploads stream live per-file progress.</p>",
        },
        {
          t: "section",
          heading: "Add one by hand",
          html:
            "<p>Use <strong>Quick Add</strong> (owner and task required). The deadline accepts plain English — type 'next Friday' or 'by EOD' and it resolves to a real date (vague times default to 5pm, so 'Friday' means end-of-day Friday).</p>",
        },
        {
          t: "splitDiagram",
          name: "pipeline",
          flip: true,
          caption: "One paste → scored, owned, deadline-bearing commitments",
          heading: "Overdue is automatic",
          html:
            "<p>You never manually mark items overdue. 'Overdue' is computed <strong>live at render time</strong> from deadline vs now — so the dashboard raises an overdue banner and a one-click 'Show overdue' filter the moment a deadline passes, with no cron flipping records. Re-pasting an overlapping chat is safe: normalized owner+task de-duplication skips anything already captured.</p>",
        },
        {
          t: "callout",
          variant: "info",
          html: "Every extraction is also written as an auditable <strong>AIOutput</strong> record with its confidence score and source quote — the evidence trail that powers the Review Queue, governance and downstream agents. Nothing is a black box.",
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: "tutorial-ask",
      navTitle: "3 · Ask & briefing",
      icon: "message",
      eyebrow: "Tutorial · Part 3",
      title: "Ask anything & the morning briefing",
      subtitle:
        "Two ways to get intelligence out without learning the app: a streamed natural-language Q&A, and a proactive daily briefing that already knows what's on fire.",
      blocks: [
        {
          t: "steps",
          heading: "Founder Ask",
          items: [
            { title: "Open Ask AI", detail: "Sidebar → Ask AI (/ask). You'll see four suggested starters." },
            { title: "Ask in plain English", detail: "Click a suggestion or type your own — 'What's overdue right now?', 'Who has the most open commitments?', 'What did we promise Acme this week?'" },
            { title: "Read the streamed answer", detail: "The whole commitment database is loaded fresh and handed to the LLM, so answers name real owners, cite real deadlines and give real counts — typed out word-by-word." },
            { title: "Follow up", detail: "Click a follow-up chip ('What should I focus on today?', 'Which clients are at risk?') to keep going; each re-queries your latest data." },
          ],
        },
        {
          t: "callout",
          variant: "info",
          html: "Answers are grounded only in your ingested commitments — if nothing matches, it says 'I don't see any data about that' rather than inventing. Keep your Gmail/WhatsApp/Slack ingestion flowing to keep that rare.",
        },
        {
          t: "section",
          heading: "The morning briefing",
          html:
            "<p>The proactive twin. It appears as a card on the Dashboard and Command Center, and gets a dedicated page at <code>/chief-of-staff</code>. It pins the model to a fixed five-section format so you can read the whole business in ~30 seconds:</p>",
        },
        {
          t: "frows",
          items: [
            { icon: "alert", title: "🔴 Urgent", detail: "Overdue items (always shown, even at zero)." },
            { icon: "calendar", title: "📅 Due today", detail: "What needs you today (always shown)." },
            { icon: "clock", title: "⚠️ This week", detail: "The next 7 days." },
            { icon: "check", title: "✅ Completed recently", detail: "Done in the last 48 hours." },
            { icon: "sparkles", title: "💡 Attention needed", detail: "Patterns worth knowing — or 'Nothing unusual, keep the momentum.'" },
          ],
        },
        {
          t: "callout",
          variant: "tip",
          title: "Trust-filtered by design",
          html: "Before generation, a Trust-Layer filter excludes any commitment scoring below 50 that still needs review, so unverified AI guesses never reach your morning plan — and a footnote ('🔎 N items pending review') tells you how many were held back. Confirm them in the <a href='#/tutorial-trust'>Review Queue</a> and they rejoin tomorrow's brief.",
        },
        {
          t: "section",
          heading: "Get it without opening the app",
          html:
            "<p>Configure a Resend (email) or Twilio/WATI (WhatsApp) channel plus <code>CRON_SECRET</code>, and the 07:00 cron emails or messages the same briefing each morning. With no LLM key, the briefing still works in a deterministic, code-computed fallback (overdue + due-today) — so the daily snapshot never goes dark.</p>",
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: "tutorial-connect",
      navTitle: "4 · Connect channels",
      icon: "plug",
      eyebrow: "Tutorial · Part 4",
      title: "Connect Gmail, Slack & WhatsApp",
      subtitle:
        "Plug in the channels you already use and BizMemory quietly turns every inbound message into tracked commitments — then nudges you before anything slips.",
      blocks: [
        {
          t: "diagram",
          name: "integrations",
          caption: "Four connectors → one commitment engine → outbound alerts on the channels you actually check",
        },
        {
          t: "section",
          heading: "Gmail (auto-extract from email)",
          html:
            "<ol>" +
            "<li>In <a href='https://console.cloud.google.com'>Google Cloud Console</a>, create a project and <strong>enable the Gmail API</strong>.</li>" +
            "<li>Configure the OAuth consent screen (<strong>External, Testing mode</strong>), add scopes <code>gmail.readonly</code> + <code>userinfo.email</code>, and add your own address as a <strong>Test user</strong>.</li>" +
            "<li>Create a <strong>Web OAuth client</strong> with redirect URI <code>http://localhost:3000/api/auth/google/callback</code>.</li>" +
            "<li>Put <code>GOOGLE_CLIENT_ID</code> / <code>GOOGLE_CLIENT_SECRET</code> in <code>.env.local</code>, restart, then <strong>Settings → Connect Gmail → Sync Now</strong>.</li>" +
            "</ol>",
        },
        {
          t: "callout",
          variant: "warn",
          title: "Don't 'Publish app'",
          html: "<code>gmail.readonly</code> is a restricted scope; publishing triggers Google's weeks-long verification. Stay in <strong>Testing</strong> mode and add up to 100 test users. (Testing-mode refresh tokens can expire after ~7 days — just reconnect.)",
        },
        {
          t: "section",
          heading: "Slack (monitor channels)",
          html:
            "<ol>" +
            "<li>At <a href='https://api.slack.com/apps'>api.slack.com/apps</a> create an app; add bot scopes <code>channels:history</code>, <code>channels:read</code>, <code>users:read</code>, <code>im:history</code>; set redirect <code>…/api/auth/slack/callback</code>.</li>" +
            "<li>Put <code>SLACK_CLIENT_ID</code> / <code>SLACK_CLIENT_SECRET</code> / <code>SLACK_SIGNING_SECRET</code> in <code>.env.local</code>.</li>" +
            "<li><strong>Settings → Connect Slack → Configure Channels</strong> and toggle the channels to monitor. <strong>Invite the bot to each one</strong> (<code>/invite @YourApp</code>) — a bot only reads channels it has joined.</li>" +
            "<li>Optional real-time: enable Event Subscriptions → request URL <code>…/api/webhooks/slack</code> (use ngrok locally) → subscribe to <code>message.channels</code>.</li>" +
            "</ol>",
        },
        {
          t: "callout",
          variant: "success",
          title: "WhatsApp — zero config",
          html: "No credentials needed: export a chat 'Without media' and drop the <code>.txt</code> at <code>/ingest/whatsapp</code>. This is inbound capture — outbound WhatsApp <em>alerts</em> are a separate concern (Twilio or WATI in Settings → Notifications).",
        },
        {
          t: "section",
          heading: "Outbound alerts",
          html:
            "<p>In <strong>Settings → Notifications</strong>, configure email (Resend: <code>RESEND_API_KEY</code> + <code>NOTIFICATION_EMAIL</code>) and/or WhatsApp (Twilio sandbox or WATI). Toggle the morning briefing, overdue alerts and at-risk-client warnings, pick a channel, and click <strong>Send test notification</strong>. The header bell also shows live derived alerts (overdue, due-today, needs-review, at-risk, pending approvals), each linking to the right page.</p>",
        },
        {
          t: "callout",
          variant: "info",
          html: "Security by default: the Slack webhook verifies every request's HMAC-SHA256 signature with a 5-minute replay window, OAuth tokens live only in the per-tenant <code>Integration</code> table and auto-refresh, and inbound email connectors skip newsletters, no-reply senders and trivially short messages so only genuine business communication reaches the extractor.",
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: "tutorial-graph",
      navTitle: "5 · Knowledge graph",
      icon: "network",
      eyebrow: "Tutorial · Part 5",
      title: "The Knowledge Graph & client risk",
      subtitle:
        "Watch your scattered commitments assemble into a living map of who owes what to whom — that quietly scores every client's risk and lets you interrogate any node in plain English.",
      blocks: [
        {
          t: "diagram",
          name: "riskGauge",
          caption: "As promises slip, a client's risk ring snaps red and its score climbs",
        },
        {
          t: "steps",
          heading: "Explore the graph",
          items: [
            { title: "Capture a few commitments", detail: "Each needs an owner; client and project are optional. These are the raw material." },
            { title: "Open Knowledge Graph (/graph)", detail: "If it's empty, click 'Build graph'; otherwise it builds automatically while 'Live' is on (polling every 12s, rebuilding every 60s)." },
            { title: "Switch views & filter", detail: "Toggle Mind map / Network; filter by People / Clients / Projects, or to At-risk / Overdue only. Search spotlights a node; hovering highlights its neighbors." },
            { title: "Click any node", detail: "A grounded AI panel opens — a plain-English summary, sources, suggested questions, and routed recommendations. The Chat tab answers questions scoped strictly to that one entity." },
          ],
        },
        {
          t: "section",
          heading: "How the risk score works",
          html:
            "<p>Entities are <strong>fully derived</strong> from commitments — owners become People, clients become Clients, projects become Projects — and linked with real foreign keys (no manual CRM upkeep). Risk is then computed deterministically per client:</p>",
        },
        {
          t: "table",
          headers: ["Signal", "Points"],
          rows: [
            ["Each overdue commitment", "+20"],
            ["Each open commitment due today or within 3 days", "+10"],
            ["Client has more than 3 open commitments", "+5 (flat)"],
            ["Total", "Capped at 100 · flips to 'at-risk' at ≥60"],
          ],
        },
        {
          t: "callout",
          variant: "tip",
          html: "Node size = commitment count, ring = health, disc color = type. A big, pulsing red client disc is a heavily-loaded, critical account worth opening first. Risk scores only refresh when the graph rebuilds — leave <code>/graph</code> on 'Live' or click 'Rebuild' before a review.",
        },
        {
          t: "section",
          heading: "Whole-business risk on the dashboard",
          html:
            "<p>Separately, an AI risk analyst reads the full graph snapshot and returns the top business risks across five categories — client risk, employee overload, project delay, commitment gaps and dependencies — each severity-ranked with a suggested action, shown in the Dashboard's <strong>Business Risks Detected</strong> panel. (The deterministic client score works with no AI key; this cross-business analysis needs a configured provider.)</p>",
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: "tutorial-trust",
      navTitle: "6 · Review & trust",
      icon: "shield",
      eyebrow: "Tutorial · Part 6",
      title: "The Review Queue & trusting the AI",
      subtitle:
        "Get the speed of automation without ever blindly trusting a black box. Anything the machine isn't sure about waits for a human before it's trusted.",
      blocks: [
        {
          t: "diagram",
          name: "trustFlow",
          caption: "AI output → confidence score → auto-applied (high) or Review Queue (low)",
        },
        {
          t: "steps",
          heading: "Clear the Review Queue",
          items: [
            { title: "Open Review Queue (/review)", detail: "It shows every low-confidence extraction (scored below 80, still unverified), sorted lowest-confidence-first so the riskiest items rise to the top." },
            { title: "Read the evidence", detail: "Each card shows the highlighted source quote and a four-factor confidence breakdown on the right — so you see exactly why the AI was unsure." },
            { title: "Decide in seconds", detail: "Confirm correct → human_verified. Edit & confirm → fix a field inline (saved as a correction that feeds the learning loop). Reject → cancels the commitment (kept, never deleted, so it stays auditable)." },
            { title: "Bulk-clear the safe end", detail: "'Confirm all above 70%' approves the safer band in one click; then hand-review only the lowest scores." },
          ],
        },
        {
          t: "section",
          heading: "The four confidence factors",
          html: "<p>The score is a deterministic weighted sum — same input, same score, no extra LLM call — and every point is justified:</p>",
        },
        {
          t: "table",
          headers: ["Factor", "Weight", "Top score when…"],
          rows: [
            ["Deadline clarity", "0–30", "an explicit calendar date (30); relative 'next Friday' (20); vague 'asap' (10)"],
            ["Owner resolution", "0–25", "exact match to a known Person (25); fuzzy match (15); new owner (10); Unassigned (0)"],
            ["Language certainty", "0–25", "direct 'will / promise / deliver' (25); hedged 'might / try to' caps at 12"],
            ["Context completeness", "0–20", "both client and project identified (20); one (10); neither (0)"],
          ],
        },
        {
          t: "callout",
          variant: "tip",
          title: "Hedging beats bravado",
          html: "Conditional language like 'I'll <em>try</em> to get to it' caps confidence even when 'will' also appears — so the engine surfaces these soft non-commitments for review instead of tracking them as firm promises you'll later be blamed for missing.",
        },
        {
          t: "section",
          heading: "The honest accuracy dashboard",
          html:
            "<p>At <code>/admin/ai-quality</code>, the AI Quality dashboard turns the whole AIOutput log into trends. Its headline 'Review accuracy' counts only items a human actually reviewed, so never-checked auto-verified items can't inflate it. It breaks accuracy down by source channel and by confidence factor, and diffs corrected items against originals — telling you exactly which prompt to tighten (e.g. 'WhatsApp deadlines get corrected most').</p>",
        },
        {
          t: "callout",
          variant: "info",
          html: "Why this matters: nothing scoring below 50 can trigger an agent action or appear in a client briefing until a human verifies it — the review gate contains the blast radius of any extraction error, which is what makes the agent layer safe to turn on.",
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: "tutorial-agents",
      navTitle: "7 · Action agents",
      icon: "bot",
      eyebrow: "Tutorial · Part 7",
      title: "Action agents: propose → approve → execute",
      subtitle:
        "Five specialized agents watch your business, draft the next right action, and never touch the outside world without your sign-off.",
      blocks: [
        {
          t: "diagram",
          name: "agentLifecycle",
          caption: "Every action passes the assertApprovalChecked gate before it can execute",
        },
        {
          t: "steps",
          heading: "Turn on an agent safely",
          items: [
            { title: "Open Settings → AI Agents", detail: "(/settings/agents) Each of the five agents shows a description, an example action, its triggers, and last-30-day stats." },
            { title: "Preview with 'Run now'", detail: "Every agent has a 'Run now' button that works even while it's off — it shows exactly what it would propose ('Proposed X, executed Y, skipped Z') so you can preview before committing." },
            { title: "Enable only what you trust", detail: "Agents are off by default. Flip a toggle on; for Collections, set 'Follow up after N days overdue' (default 5)." },
            { title: "Approve in the inbox", detail: "Go to Approvals (/approvals). Each card shows the agent, the action, its reason, a confidence pill and (for irreversible actions) a warning. Approve, Edit & approve (tweak the message), or Reject. Approving also executes immediately." },
          ],
        },
        {
          t: "table",
          heading: "The five agents",
          headers: ["Agent", "What it watches & drafts"],
          rows: [
            ["Collections", "Overdue, high-risk invoices → a polite-but-firm reminder whose tone escalates with follow-up count."],
            ["Scheduling", "Open commitments with meeting intent ('book a demo') → a proposed calendar event with time slots and attendees."],
            ["CRM Sync", "A closed sales-stage commitment or a paid invoice → the matching CRM/ERP field update (simulated until a live CRM is connected)."],
            ["Client Update", "Each active project → a transparent weekly status email (delays included with mitigation framing)."],
            ["Task Delegation", "Unassigned commitments → the best owner, based on who handled similar work for that client; reassigns and notifies on approval."],
          ],
        },
        {
          t: "callout",
          variant: "danger",
          title: "The hard safety gate",
          html: "Every executor calls <code>assertApprovalChecked()</code> as its first line. It refuses to run unless the request exists, is <code>approved</code>/<code>auto_approved</code>, and hasn't already executed — re-reading a fresh copy from the database first. <strong>No email is sent, no invoice flipped, no commitment closed without an authorized request behind it.</strong> This is enforced in code, not convention.",
        },
        {
          t: "section",
          heading: "Earning autonomy",
          html:
            "<p>Whether a proposal waits for you is decided by <strong>governance settings</strong>, not the agent. The default is maximum caution — nothing auto-approves. When you opt in per action type (Settings → Governance), a hard global floor still applies: <strong>auto-approval requires confidence ≥ 90</strong>, regardless of your slider. Reserve 'Always auto-approve' for reversible, low-risk actions like marking a commitment done — never for sending emails. Agents also dedupe (5-day window) so they don't spam you across daily runs, and every proposal, approval, rejection and execution is attributed to the agent in the audit trail.</p>",
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: "tutorial-foresight",
      navTitle: "8 · Foresight",
      icon: "trending",
      eyebrow: "Tutorial · Part 8",
      title: "Predictions, continuity & Mission Control",
      subtitle:
        "The payoff of all that captured data: a deterministic crystal ball, a key-person risk brain, and one command pane that tells you exactly what needs attention now.",
      blocks: [
        {
          t: "splitDiagram",
          name: "predictions",
          flip: true,
          caption: "History (solid) + forecast (dashed) with an early-warning marker",
          heading: "Predictions",
          html:
            "<p>Open <code>/predictions</code> for forward-looking foresight, computed live with <strong>no black-box ML</strong> — every number ships with the exact signals that produced it. Read the <strong>Business Health gauge</strong> (a 0–100 blend of completion, on-time delivery, collection, client health and workload balance), then scan:</p>" +
            "<ul>" +
            "<li><strong>Client churn risk</strong> — a probability per client with its receipts, plotted on a churn-vs-revenue matrix so you save the top-right (high probability + high money) first.</li>" +
            "<li><strong>Deadline-miss risk</strong> — the 12 commitments most likely to slip, personalised to each owner's learned late-rate.</li>" +
            "<li><strong>Revenue forecast</strong> — six months of actual collections plus a receivables-grounded 3-month projection and 30/60/90-day cash windows.</li>" +
            "<li><strong>Early warnings</strong> — revenue cliff, drying pipeline, team burnout, client drift — flagged 2–6 weeks early.</li>" +
            "</ul>",
        },
        {
          t: "callout",
          variant: "tip",
          html: "Click <strong>Save snapshot</strong> weekly: the system auto-resolves past predictions against real outcomes and builds a per-type accuracy track record, so you can prove the model actually works for <em>your</em> business rather than taking it on faith.",
        },
        {
          t: "section",
          heading: "Business Continuity Brain",
          html:
            "<p>Open <code>/continuity</code> to answer the question every owner dreads: <em>what breaks if this person doesn't show up tomorrow?</em> Each person gets an <strong>irreplaceability score</strong> (driven mostly by being the sole handler of a client — worth 22 points each), rolled into one org-wide Business Continuity Score. Run a <strong>what-if simulation</strong> (30/60/90 days) to see clients at risk, commitments at risk, and rupee revenue exposed — then click <strong>Transfer</strong> to spawn real, tracked handover commitments so knowledge gets documented instead of walking out the door.</p>",
        },
        {
          t: "splitDiagram",
          name: "continuity",
          caption: "Pull a key person out and watch what breaks — quantified before you lose them",
          heading: "Mission Control",
          html:
            "<p>Open <code>/mission-control</code> as your executive capstone. It fuses five engines — predictions, relationships, alignment, cashflow and playbooks — into a single <strong>OS health score</strong> (Thriving / Steady / Strained / Critical), a module status board, data-coverage diagnostics, and a <strong>severity-ranked 'what needs attention' feed</strong> where every row deep-links to the module that owns it. It auto-refreshes every 60 seconds — ideal left open on a second screen as a live operations radar.</p>",
        },
        {
          t: "callout",
          variant: "success",
          title: "You've completed the tutorial",
          html: "You now know the full loop — capture, understand, trust, act, predict and protect. For the exact algorithms, routes, and business value behind each module, continue to the <a href='#/commitment-engine'>Module Reference</a>.",
        },
      ],
    },
  ],
});

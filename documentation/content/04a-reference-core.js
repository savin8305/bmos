GROUP({
  title: "Module Reference · Core",
  icon: "layers",
  pages: [
    /* ---------------------------------------------------------------- */
    {
      id: "commitment-engine",
      navTitle: "Commitment Engine",
      icon: "inbox",
      eyebrow: "Module Reference",
      title: "Commitment Engine & Ingestion",
      subtitle:
        "The front door of BizMemory. Paste any meeting, chat, or email and watch it become a tracked list of who promised what, to whom, and by when.",
      blocks: [
        {
          t: "diagram",
          name: "pipeline",
          caption: "Raw text → source-tuned LLM extraction → four-factor scoring → deduped, saved, and live-overdue commitments",
        },
        {
          t: "prose",
          html:
            "<p>The Commitment Engine turns unstructured business chatter into structured, owned, deadline-bearing commitments the rest of the system can track, score and act on. You paste or upload raw text; an LLM extracts each promise into a clean record (owner, task, client, project, deadline, priority, confidence, and the exact source quote); a deterministic engine scores it 0–100 and flags weak ones for review; duplicates are skipped; and free-text deadlines like 'next Friday' become real dates. Every extraction is saved both as a <strong>Commitment</strong> and as an auditable <strong>AIOutput</strong> record — so nothing is a black box.</p>",
        },
        {
          t: "section",
          heading: "From raw text to structured commitments",
          html:
            "<p>The core lives in <code>lib/extract.ts</code>. <code>extractCommitments()</code> sends your text to the LLM with a source-specific system prompt and asks for a strict JSON array. Because model output can be messy, <code>parseJsonArray()</code> tries the raw response, then any fenced <code>```json</code> block, then the substring between the first <code>[</code> and last <code>]</code> — so a stray sentence before the array won't break ingestion. Each object is normalized: junk trimmed, <code>'null'/'none'/'n/a'</code> treated as empty, a missing owner defaulted to 'Unassigned', priority and confidence clamped. Items with no task are dropped entirely.</p>",
        },
        {
          t: "section",
          heading: "Source-aware prompts",
          html:
            "<p><code>lib/prompts.ts</code> defines tailored prompts that share one common field contract. The WhatsApp prompt frames the text as a business chat; Gmail/Outlook prompts focus on email threads (Outlook additionally ignores signatures, disclaimers and footers); the Slack prompt injects channel, date and participant context. Every prompt ends with 'Return ONLY a valid JSON array … return [] if none' to keep parsing reliable.</p>",
        },
        {
          t: "section",
          heading: "The hardened WhatsApp pipeline",
          html:
            "<p>WhatsApp exports are notoriously inconsistent, so <code>lib/whatsapp-parser.ts</code> recognizes both Android and iOS formats, handles 12/24-hour times and 2/4-digit years, auto-detects day-first vs month-first dates, strips invisible LTR/RTL marks, filters ~20 kinds of system notices and media placeholders, and stitches multi-line messages back together. Real messages are chunked into overlapping ~30-message windows (5-message overlap) so long chats are processed without losing context at the seams.</p>",
        },
        {
          t: "section",
          heading: "Saving, deduping & the audit trail",
          html:
            "<p><code>saveExtractedCommitments()</code> builds a dedupe key from normalized <code>owner+task</code> and skips anything already in the database or earlier in the same batch. For each new item it parses the free-text deadline into a real Date, computes the confidence score and factors, writes a <strong>Commitment</strong> (with score and <code>needsReview</code> denormalized for fast lists), and simultaneously writes a canonical <strong>AIOutput</strong> row (<code>outputType: 'commitment_extraction'</code>) holding the raw output, factor breakdown, verification status and a link back to the commitment.</p>",
        },
        {
          t: "callout",
          variant: "tip",
          title: "Overdue is computed, not stored",
          html: "<code>effectiveStatus()</code> treats any open commitment whose deadline has passed (and isn't today) as overdue at render time — so the dashboard's overdue banner stays correct automatically without any cron flipping records.",
        },
        {
          t: "stats",
          items: [
            { value: "8", label: "Fields per commitment", note: "owner, task, client, project, deadline, priority, confidence, source quote" },
            { value: "0–100", label: "Confidence score", note: "deterministic, recomputed identically every time" },
            { value: "30", label: "Msg window (WhatsApp)", note: "overlapping chunks, 5-msg overlap" },
            { value: "10 / 10MB", label: "Bulk upload limit", note: ".txt exports only" },
          ],
        },
        {
          t: "cards",
          cols: 2,
          items: [
            { icon: "target", accent: "teal", title: "Where it's most effective", detail: "Founders running back-to-back client calls; teams living in WhatsApp; agencies juggling many clients; onboarding a backlog by bulk-importing historical chat exports." },
            { icon: "wallet", accent: "emerald", title: "Business value", detail: "Eliminates the silent dropped promise — the most common, most expensive failure in client work — by capturing commitments the moment they're made, not when someone remembers to log them." },
          ],
        },
        {
          t: "table",
          heading: "Key routes",
          headers: ["Route", "Purpose"],
          rows: [
            ["<code>/ingest</code>", "Paste-and-extract UI with source tabs and review-and-edit cards"],
            ["<code>/ingest/whatsapp</code>", "Drag-and-drop WhatsApp importer (single + bulk SSE streaming)"],
            ["<code>POST /api/extract</code>", "Extract from pasted text, log ingestion, save scored commitments"],
            ["<code>GET /api/extract</code>", "Ingestion stats (today / this week / total)"],
            ["<code>GET·POST /api/commitments</code>", "List all (enriched with confidence) / manual Quick Add"],
            ["<code>PATCH·DELETE /api/commitments/:id</code>", "Update status/fields (re-parse deadline) / remove"],
          ],
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: "founder-ask",
      navTitle: "Founder Ask & Briefing",
      icon: "message",
      eyebrow: "Module Reference",
      title: "Founder Ask & Morning Briefing",
      subtitle:
        "Ask your whole business anything in plain English, and wake up to an AI-written briefing that already knows what's on fire.",
      blocks: [
        {
          t: "prose",
          html:
            "<p>Two complementary ways to get intelligence out without learning the app. <strong>Founder Ask</strong> (<code>/ask</code>) is a reactive, streamed Q&A console. The <strong>Morning Briefing</strong> is proactive — a fixed-format daily snapshot. Both share one persona ('AI Chief of Staff for a business founder') and one source of truth, the Commitment table, and neither invents data.</p>",
        },
        {
          t: "section",
          heading: "How context is assembled",
          html:
            "<p>This is why answers feel specific. On every question, the route loads the <strong>full</strong> commitment list (ordered by deadline), serializes it to JSON, and embeds it directly in the system prompt — so the model sees every owner, task, client, deadline, status and source quote at once. Today's date is injected so relative reasoning ('overdue', 'due today', 'this week') stays correct. Answers stream token-by-token over a <code>ReadableStream</code> with buffering disabled, so the first words appear almost instantly; <code>max_tokens</code> is 2048 — detailed but scan-friendly.</p>",
        },
        {
          t: "section",
          heading: "The briefing's fixed format & smarts",
          html:
            "<p><code>generateBriefing()</code> pins the model to an exact five-section template (Urgent · Due Today · This Week · Completed Recently · Attention Needed). Before generation, a <strong>Trust-Layer filter</strong> excludes any commitment scoring below 50 that still needs review, with a footnote counting how many were held back. An optional industry section appends manufacturing / logistics / construction summaries when a module is active.</p>",
        },
        {
          t: "callout",
          variant: "tip",
          title: "Never goes dark",
          html: "With no LLM key, Founder Ask returns a clear setup message, but the briefing falls back to a fully deterministic, code-computed version (overdue + due-today) that still respects the trust filter. The same briefing also delivers by email/WhatsApp at 07:00 via cron.",
        },
        {
          t: "stats",
          items: [
            { value: "2048", label: "Max answer tokens", note: "Founder Ask and briefing" },
            { value: "5", label: "Briefing sections", note: "Urgent → Attention Needed" },
            { value: "48h", label: "Completed window", note: "done items shown in 'Completed Recently'" },
            { value: "07:00", label: "Daily delivery", note: "cron-scheduled email/WhatsApp" },
          ],
        },
        {
          t: "cards",
          cols: 2,
          items: [
            { icon: "target", accent: "teal", title: "Where it's most effective", detail: "A founder starting the day who wants one place that says 'here's what's on fire'; quick gut-checks before a client call; teams without an executive assistant." },
            { icon: "clock", accent: "emerald", title: "Business value", detail: "Compresses daily cross-tool triage into a ~30-second read; surfaces overdue and due-today items by name and owner before they become client problems." },
          ],
        },
        {
          t: "table",
          heading: "Key routes",
          headers: ["Route", "Purpose"],
          rows: [
            ["<code>/ask</code>", "Founder Ask chat page ('Ask AI')"],
            ["<code>POST /api/ask</code>", "Streams the LLM answer over the full commitments database"],
            ["<code>GET /api/briefing</code>", "Returns the generated { date, briefing }"],
            ["<code>/chief-of-staff</code>", "Narrated daily briefing with decision + alerts rails"],
            ["<code>/api/cron/morning-briefing</code>", "07:00 scheduled email/WhatsApp delivery"],
          ],
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: "knowledge-graph",
      navTitle: "Knowledge Graph",
      icon: "network",
      eyebrow: "Module Reference",
      title: "Knowledge Graph & Risk Intelligence",
      subtitle:
        "A living, self-rebuilding map of who owes what to whom — that quietly scores every client's risk and lets you interrogate any node in plain English.",
      blocks: [
        {
          t: "splitDiagram",
          name: "riskGauge",
          flip: true,
          caption: "Risk: +20 overdue · +10 due-soon · +5 for many open — capped at 100, at-risk at 60",
          heading: "Fully derived, never hand-maintained",
          html:
            "<p><code>POST /api/knowledge-graph/build</code> reads every commitment and derives the canonical entities — each distinct owner a Person, each client an upserted Client, each project an upserted Project — matching names with a normalizer so 'Acme Corp' and 'acme  corp' resolve to one. It writes the IDs back onto commitments so links are real foreign keys, then deletes and regenerates all nodes/edges from current data, so the visual graph can never drift out of sync. The build is idempotent.</p>",
        },
        {
          t: "section",
          heading: "Live health rings & visualization",
          html:
            "<p>The <code>/graph</code> page polls every 12 seconds and silently rebuilds every 60 (visible tab only). Disc color encodes entity type (indigo person, sky client, violet project); the ring encodes health — critical (red, pulsing), needs-attention (amber), on-track (green), idle (slate). Node size scales with commitment count, and cached positions keep the layout from jumping. Two views: a NotebookLM-style mind map and a force-directed network; mobile falls back to ranked lists.</p>",
        },
        {
          t: "section",
          heading: "Node intelligence — a grounded AI panel per entity",
          html:
            "<p>Clicking any node opens a panel backed by <code>lib/node-intelligence.ts</code>. It gathers everything the OS knows about that one entity — its commitments, the client's risk and invoices, the people involved, meetings that mention it — and produces a plain-English brief, sources, suggested questions, and routed recommendations that deep-link into the right module (overdue → Playbooks, risky client → Relationships/Cashflow, overloaded person → Team Load). The Chat tab streams answers grounded <em>only</em> in that node's context — it cites owners, tasks, deadlines and amounts, or says it doesn't know.</p>",
        },
        {
          t: "stats",
          items: [
            { value: "3", label: "Relationship types", note: "promised_to · assigned_to · belongs_to" },
            { value: "12s / 60s", label: "Refresh / rebuild", note: "live polling and silent rebuild" },
            { value: "5", label: "AI risk categories", note: "client · overload · delay · gap · dependency" },
            { value: "≥60", label: "At-risk threshold", note: "client risk score flips status" },
          ],
        },
        {
          t: "cards",
          cols: 2,
          items: [
            { icon: "trending", accent: "teal", title: "Where it's most effective", detail: "A founder who wants a 'who owes what to whom' picture without maintaining a CRM; spotting churn early as clients silently cross the at-risk threshold; catching an overloaded teammate before they drop a ball." },
            { icon: "shield", accent: "emerald", title: "Business value", detail: "Turns scattered promises into early-warning signals and eliminates manual graph/CRM upkeep — the map is always current because it's derived from commitments you already capture." },
          ],
        },
        {
          t: "table",
          heading: "Key routes",
          headers: ["Route", "Purpose"],
          rows: [
            ["<code>/graph</code>", "Knowledge Graph page (mind map + network + side panel)"],
            ["<code>/clients/[id]</code>", "Client detail: risk, status, AI summary, commitment timeline"],
            ["<code>POST /api/knowledge-graph/build</code>", "Derive entities, score risk, rebuild nodes/edges"],
            ["<code>POST /api/graph/node</code> · <code>/node/chat</code>", "Grounded node brief / streaming node-scoped chat"],
            ["<code>GET /api/intelligence/risks</code>", "LLM risk analysis across the whole business"],
          ],
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: "trust-layer",
      navTitle: "Trust Layer",
      icon: "shield",
      eyebrow: "Module Reference",
      title: "The Trust Layer",
      subtitle:
        "The safety harness around BizMemory's AI. Every extraction earns a transparent 0–100 score, and anything the machine isn't sure about waits for a human before it's ever trusted.",
      blocks: [
        {
          t: "diagram",
          name: "trustFlow",
          caption: "Score → auto-verify (≥80) or Review Queue (<80) → human decision feeds back into AI Quality",
        },
        {
          t: "section",
          heading: "The confidence engine: four factors, one explainable score",
          html:
            "<p><code>lib/confidence-engine.ts</code> assigns every extraction a 0–100 score with <strong>no extra LLM call</strong> — deterministic, so the same input always scores the same and the breakdown can be shown to a human. The total is a weighted sum of four factors, each with its own ceiling and a human-readable reason. Two thresholds drive everything: <code>AUTO_VERIFY_THRESHOLD = 80</code> and <code>REVIEW_THRESHOLD = 50</code>.</p>",
        },
        {
          t: "table",
          headers: ["Factor", "Max", "Scoring"],
          rows: [
            ["Deadline clarity", "30", "explicit date 30 · relative 20 · vague 'asap' 10 · none 0"],
            ["Owner resolution", "25", "exact known Person 25 · fuzzy 15 · new 10 · Unassigned 0"],
            ["Language certainty", "25", "direct 'will/promise' 25 · hedged 'might/try to' capped 12 · implied 5"],
            ["Context completeness", "20", "client + project 20 · one of them 10 · neither 0"],
          ],
        },
        {
          t: "section",
          heading: "AIOutput: the canonical trust record",
          html:
            "<p>Every extraction is written to the <strong>AIOutput</strong> table alongside the Commitment it created — the single source of truth for the Trust Layer. It stores the raw output, <code>confidenceScore</code>, the full <code>confidenceFactors</code> JSON, <code>verificationStatus</code> (unverified / auto_verified / human_verified / human_corrected / rejected), who verified it and when, and the human-corrected version if any. It's never deleted — even a rejected item is kept — so the table doubles as an audit trail that governance and agents build on.</p>",
        },
        {
          t: "section",
          heading: "The Review Queue & honest accuracy",
          html:
            "<p><code>/review</code> surfaces only unverified items scored below 80, lowest-confidence-first. Each card shows the highlighted source quote, editable fields, and the four-factor breakdown. <strong>Confirm</strong> → human_verified; <strong>Edit &amp; confirm</strong> → human_corrected (the correction feeds the learning loop); <strong>Reject</strong> → cancels the commitment rather than deleting it. The <code>/admin/ai-quality</code> dashboard computes 'Review accuracy' only over items a human actually reviewed — so never-checked auto-verified items can't inflate it — and diffs corrections to point you at the exact prompt to fix.</p>",
        },
        {
          t: "stats",
          items: [
            { value: "80 / 50", label: "Auto-verify / review", note: "≥80 proceeds · <50 must be reviewed" },
            { value: "30/25/25/20", label: "Factor weights", note: "deadline · owner · language · context" },
            { value: "≥70", label: "Bulk-confirm default", note: "clears the safer end of the queue" },
            { value: "5", label: "Verification states", note: "unverified → rejected, all retained" },
          ],
        },
        {
          t: "cards",
          cols: 2,
          items: [
            { icon: "eye", accent: "teal", title: "Where it's most effective", detail: "High-volume inboxes where AI extracts dozens of commitments a week; teams nervous about 'AI hallucinations'; any place where AI feeds downstream automation (agents, briefings)." },
            { icon: "git", accent: "emerald", title: "Business value", detail: "Removes the trust barrier to adopting AI — every extraction is explainable and reversible — and creates a self-improving loop where corrections compound extraction accuracy over time." },
          ],
        },
        {
          t: "callout",
          variant: "tip",
          html: "A green dot with an emerald ring means a <em>human</em> verified it, not just the AI. Treat 'Review accuracy' as honest-but-conservative: it excludes auto-verified items by design, so a modest number reflects only the hard cases humans actually touched.",
        },
      ],
    },
  ],
});

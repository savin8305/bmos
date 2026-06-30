GROUP({
  title: "Module Reference · Governance",
  icon: "scale",
  pages: [
    /* ---------------------------------------------------------------- */
    {
      id: "governance",
      navTitle: "Governance & Compliance",
      icon: "scale",
      eyebrow: "Module Reference",
      title: "Governance & Compliance",
      subtitle:
        "The control plane that makes it safe to let AI act. Every move is proposed, gated by your rules, executed only on approval, and recorded forever in a tamper-evident trail you can hand to any auditor.",
      blocks: [
        {
          t: "diagram",
          name: "auditChain",
          caption: "Every write is intercepted and chained into an immutable record of who, what, when and why",
        },
        {
          t: "section",
          heading: "The safety-net audit trail",
          html:
            "<p>The audit trail has two layers. The explicit layer, <code>logAction()</code>, records non-CRUD events (approve, reject, execute_action, send_email). The automatic layer, <code>auditExtension()</code>, is a Prisma <code>$extends</code> interceptor that wraps every create/update/delete on five audited models — <strong>Commitment, Invoice, Client, Project, Integration</strong> — reading the before-state, capturing the after-state, and writing an AuditLog row. This is the safety net: <strong>even a mutation that forgets to log itself is still recorded</strong>, so the trail can't be quietly bypassed.</p>",
        },
        {
          t: "section",
          heading: "Four-actor attribution",
          html:
            "<p>Every entry is attributed to one of four actor types — <code>user</code>, <code>ai_agent</code>, <code>system</code>, <code>integration</code> — flowing through <code>AsyncLocalStorage</code>. Wrap work in <code>runWithActor({ actorType, actorId, reason })</code> and any auto-captured logs inside it inherit that identity and reason. When an agent executes an approved action, the change is automatically stamped to e.g. <code>collections_agent</code> with the agent's reason and the linking <code>approvalId</code>.</p>",
        },
        {
          t: "section",
          heading: "The approval gate & per-action policy",
          html:
            "<p>Agents never touch external systems directly — they propose an <strong>ApprovalRequest</strong>. The executor enforces a hard rule via <code>assertApprovalChecked()</code>: it throws unless the request exists, is <code>approved</code>/<code>auto_approved</code>, and hasn't already executed. For each of the eight action types a founder picks a mode: <em>Always require approval</em>, <em>Auto-approve if confident</em>, or <em>Always auto-approve</em> — but a hard global floor applies: <code>shouldAutoApprove()</code> uses <code>Math.max(90, minConfidence)</code>, so <strong>nothing below 90 confidence ever auto-approves</strong>. The default ships with every action set to manual.</p>",
        },
        {
          t: "callout",
          variant: "warn",
          title: "48-hour expiry & honest gaps",
          html: "Pending requests carry a 48-hour TTL and auto-expire so stale proposals never linger as a silent liability. The compliance report deliberately surfaces <strong>flagged items</strong> — AI outputs scoring under 50 that no human ever reviewed — so the report stays honest rather than flattering.",
        },
        {
          t: "section",
          heading: "Compliance reporting & export",
          html:
            "<p><code>buildComplianceReport(from, to)</code> summarizes 'our AI usage is controlled and traceable' over any window: total actions split by human vs each AI agent vs system vs integration; approval outcomes; data changes per entity type; AI review accuracy; and the flagged-items gap. The audit log exports to <strong>CSV</strong> (up to 5,000 rows) and the compliance report to a branded <strong>PDF</strong> ('AI Governance &amp; Compliance Report') rendered with @react-pdf/renderer.</p>",
        },
        {
          t: "stats",
          items: [
            { value: "5", label: "Auto-audited models", note: "before/after on every write" },
            { value: "8", label: "Approvable action types", note: "send_email, create_invoice, mark_commitment_done…" },
            { value: "≥90", label: "Auto-approve floor", note: "hard global guardrail" },
            { value: "48h", label: "Pending-request TTL", note: "stale proposals auto-expire" },
          ],
        },
        {
          t: "cards",
          cols: 2,
          items: [
            { icon: "lock", accent: "teal", title: "Where it's most effective", detail: "Letting AI chase invoices or message clients without giving up control; regulated/audit-sensitive SMEs; client due-diligence reviews; reconstructing exactly what changed on a record and who changed it." },
            { icon: "file", accent: "emerald", title: "Business value", detail: "Makes AI adoption safe by default and cuts compliance prep from a scramble to a click — a date-ranged PDF/CSV reconstructs who did what, when, with full before/after detail." },
          ],
        },
        {
          t: "table",
          heading: "Key routes",
          headers: ["Route", "Purpose"],
          rows: [
            ["<code>/approvals</code>", "The approval inbox (review, edit, approve, reject, bulk-approve)"],
            ["<code>/settings/governance</code>", "Per-action auto-approve policy, approvers, notifications"],
            ["<code>/settings/audit-log</code>", "Filterable trail with before/after diffs + CSV export"],
            ["<code>/settings/compliance</code>", "Date-ranged compliance report with PDF download"],
            ["<code>GET·PUT /api/approval-settings</code>", "Read settings + action catalog / update policy"],
          ],
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: "action-agents",
      navTitle: "Action Agents",
      icon: "bot",
      eyebrow: "Module Reference",
      title: "Action Agents",
      subtitle:
        "Five specialized AI agents that watch your business, draft the next right action, and never touch the outside world without your sign-off.",
      blocks: [
        {
          t: "diagram",
          name: "agentLifecycle",
          caption: "propose → approve → execute → audit, with an auto-approve fast lane only at confidence ≥ 90",
        },
        {
          t: "section",
          heading: "The propose → approve → execute lifecycle",
          html:
            "<p>No agent ever calls an external system on its own. Each agent's <code>run()</code> scans your real Prisma data, drafts a specific action with the LLM, and calls <code>propose()</code>, which creates an ApprovalRequest attributed to that agent. It lands as 'pending' unless governance auto-approves it; only after a human approves does the executor perform the real side effect, stamp <code>executedAt</code>, store the result, and audit-log it. A rejected request is never executed.</p>",
        },
        {
          t: "section",
          heading: "Data-first, LLM-optional, anti-spam",
          html:
            "<p>Agents don't hallucinate work — they query your actual records (overdue invoices, open commitments, active projects) and only then ask the LLM to write the message. The shared <code>draftJSON()</code> helper returns null when there's no key or the call fails, so every agent has a deterministic fallback and keeps working without an LLM. <code>propose()</code> also dedupes: it blocks re-proposing the same target within a 5-day window while a prior request is live, so agents don't spam you across daily runs.</p>",
        },
        {
          t: "table",
          heading: "The five agents",
          headers: ["Agent", "Trigger", "Drafts"],
          rows: [
            ["Collections", "overdue, high-risk invoices (riskScore > 50)", "a reminder whose tone escalates with follow-up count"],
            ["Scheduling", "open commitments with meeting intent (regex pre-filter)", "a calendar event with title, time slots, attendees"],
            ["CRM Sync", "a closed sales-stage commitment or a paid invoice", "the matching CRM/ERP field update (simulated today)"],
            ["Client Update", "each active/at-risk/delayed project", "a transparent weekly status email (delays + mitigation)"],
            ["Task Delegation", "unassigned open/overdue commitments", "the best owner from who did similar work for that client"],
          ],
        },
        {
          t: "callout",
          variant: "info",
          title: "What execution actually does",
          html: "<code>send_email</code> / <code>send_whatsapp_message</code> dispatch (when configured); <code>update_invoice_status</code>, <code>mark_commitment_done</code> and <code>create_task</code> write to the local DB. <code>update_crm_field</code> and <code>create_calendar_event</code> are <strong>simulated</strong> — they record the intended change with a note for the audit trail until a live CRM / Google Calendar scope is wired. A missing target returns <code>{skipped:true}</code>; a failed handler retries once, then alerts the founder.",
        },
        {
          t: "stats",
          items: [
            { value: "5", label: "Agents", note: "all off by default" },
            { value: "≥90", label: "Auto-approve floor", note: "unless explicitly 'always'" },
            { value: "5 days", label: "Dedupe window", note: "won't re-propose a live target" },
            { value: "30s", label: "Activity refresh", note: "the /agents timeline polls live" },
          ],
        },
        {
          t: "cards",
          cols: 2,
          items: [
            { icon: "wallet", accent: "teal", title: "Where it's most effective", detail: "SMEs drowning in overdue receivables; teams where 'let's book a demo' never becomes a calendar event; agencies that owe clients regular updates but let them slip." },
            { icon: "shield", accent: "emerald", title: "Business value", detail: "Protects cash flow and stops promises leaking, while the approve-before-execute model plus the assertApprovalChecked gate give automation leverage without losing control." },
          ],
        },
        {
          t: "callout",
          variant: "tip",
          html: "Use <strong>'Run now'</strong> on a disabled agent to safely preview its proposals ('Proposed X, executed Y, skipped Z') before turning it on. Every agent action is auto-attributed as <code>actorType: 'ai_agent'</code>, so the audit log cleanly separates AI-initiated changes from human ones.",
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: "industry-modules",
      navTitle: "Industry Modules",
      icon: "factory",
      eyebrow: "Module Reference",
      title: "Industry Modules",
      subtitle:
        "Flip one switch and BizMemory grows a vertical brain — manufacturing, logistics, or construction — that reads material orders, delivery trips and site updates straight out of your everyday messages.",
      blocks: [
        {
          t: "prose",
          html:
            "<p>Industry Modules let a business tell BizMemory what it actually does, and the product reshapes itself accordingly. The design is strictly <strong>additive and reversible</strong>: a generic business sees the core product unchanged, while a vertical business gains industry-specific dashboard widgets, a second AI extraction pass, delay detection, and a tailored briefing section. The entire feature keys off a single field — <code>industryModule</code> on a singleton BusinessProfile — and switching back to 'Generic' simply hides the extras without deleting any data.</p>",
        },
        {
          t: "cards",
          cols: 3,
          items: [
            { icon: "factory", accent: "amber", title: "Manufacturing", detail: "A Material Orders widget; orders auto-flip to 'delayed' when their expected date passes; a 'Check project impact' button cross-references delayed orders with project commitments and drafts a client heads-up message." },
            { icon: "bot", accent: "teal", title: "Logistics", detail: "Today's Deliveries + Fleet Status widgets; trips self-flag late; add trips and vehicles inline; the briefing gains a 🚚 Fleet & Deliveries section." },
            { icon: "layers", accent: "violet", title: "Construction", detail: "Project Progress bars with trend arrows + a Recent Site Updates feed; supervisors send a photo + caption over WhatsApp that becomes a structured SiteUpdate (work done, % complete, issues, weather)." },
          ],
        },
        {
          t: "section",
          heading: "Two-pass extraction: the same message, read twice",
          html:
            "<p>Industry intelligence rides the existing ingestion pipeline. When you ingest text or upload a WhatsApp export, normal commitment extraction runs first; then <code>extractAndSaveIndustryRecords()</code> runs a focused second LLM pass with a module-specific prompt, pulling only material orders / delivery trips / site updates from the very same source text. It's best-effort and wrapped so an industry failure can never break the commitment pipeline, and it dedupes records matching the same key fields within 24 hours.</p>",
        },
        {
          t: "callout",
          variant: "tip",
          title: "Delay detection is computed, not stored",
          html: "<code>effectiveMaterialStatus()</code> and <code>effectiveTripStatus()</code> mark an order/trip 'delayed' the moment its expected date passes — no manual status change. Always include a project name when capturing: projects are resolved/created by case-insensitive name, which is what links a delay to the commitments it threatens.",
        },
        {
          t: "section",
          heading: "Governed by the Trust Layer",
          html:
            "<p>Industry records aren't created silently. Each writes a confidence-scored <strong>AIOutput</strong> row (completeness-based: how many key fields the AI found). Records scoring ≥80 are auto_verified; below that they're unverified and flow into the Review Queue — so a manufacturer can trust the high-confidence orders and quickly vet the half-complete ones.</p>",
        },
        {
          t: "stats",
          items: [
            { value: "3", label: "Verticals", note: "Manufacturing · Logistics · Construction" },
            { value: "1 field", label: "Toggles everything", note: "data never deleted on switch" },
            { value: "80", label: "Auto-verify threshold", note: "below → Review Queue" },
            { value: "24h", label: "Dedup window", note: "repeated messages don't duplicate" },
          ],
        },
        {
          t: "cards",
          cols: 2,
          items: [
            { icon: "target", accent: "teal", title: "Where it's most effective", detail: "A manufacturer where one late material blows a client deadline; a logistics firm needing a daily delivery/fleet view; a contractor wanting site progress and weather issues captured from WhatsApp photos." },
            { icon: "wallet", accent: "emerald", title: "Business value", detail: "Turns unstructured field chatter into a tracked operational record automatically, and surfaces delays before they become broken client promises — reusing the ingestion pipeline you already run." },
          ],
        },
        {
          t: "table",
          heading: "Key routes",
          headers: ["Route", "Purpose"],
          rows: [
            ["<code>/settings/industry</code>", "Select Generic / Manufacturing / Logistics / Construction"],
            ["<code>GET·PUT /api/industry</code>", "Read or set the selected module"],
            ["<code>/api/industry/manufacturing/dependencies</code>", "Delay → project impact analysis"],
            ["<code>/api/industry/logistics</code> · <code>/construction</code>", "Trips & fleet / progress & site updates"],
          ],
        },
      ],
    },
  ],
});

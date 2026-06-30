export const meta = {
  name: 'bizmemory-docs-research',
  description: 'Deep-read every BizMemory module cluster to extract grounded content for a visual documentation site',
  phases: [
    { title: 'Module deep-dives' },
    { title: 'Cross-cutting topics' },
  ],
}

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    name: { type: 'string' },
    tagline: { type: 'string', description: 'One vivid sentence' },
    summary: { type: 'string', description: '3-6 sentence plain-English explanation of what this is and why it matters' },
    sections: {
      type: 'array',
      description: 'Detailed explanatory sections (3-7). Each has a heading, a prose body (2-5 sentences), and optional bullets.',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          heading: { type: 'string' },
          body: { type: 'string' },
          bullets: { type: 'array', items: { type: 'string' } },
        },
        required: ['heading', 'body'],
      },
    },
    howItWorks: { type: 'array', description: 'Ordered step-by-step of the mechanism/pipeline', items: { type: 'string' } },
    keyFeatures: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: { title: { type: 'string' }, detail: { type: 'string' } },
        required: ['title', 'detail'],
      },
    },
    howToUse: { type: 'array', description: 'Concrete UI/CLI steps a user takes, grounded in actual pages/routes', items: { type: 'string' } },
    whereEffective: { type: 'array', description: 'Scenarios / situations where this shines', items: { type: 'string' } },
    businessValue: { type: 'array', description: 'How it helps the company; quantify where you reasonably can', items: { type: 'string' } },
    keyRoutes: { type: 'array', items: { type: 'string' } },
    keyFiles: { type: 'array', items: { type: 'string' } },
    dataModels: { type: 'array', items: { type: 'string' } },
    diagramSuggestion: { type: 'string', description: 'What animated visual would best illustrate this concept' },
    proTips: { type: 'array', items: { type: 'string' } },
    stats: {
      type: 'array',
      description: 'Quantifiable claims for ROI/impact callouts, only if grounded',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: { label: { type: 'string' }, value: { type: 'string' }, note: { type: 'string' } },
        required: ['label', 'value'],
      },
    },
  },
  required: ['name', 'tagline', 'summary', 'sections', 'keyFeatures', 'howToUse', 'whereEffective', 'businessValue'],
}

const CONTEXT = `You are researching the codebase of "Business Memory OS" (a.k.a. BizMemory) — a Next.js 14 (App Router) + Prisma + multi-LLM full-stack "business operating system" for SMEs. Its core idea: turn the messy stream of meetings, chats and emails into tracked commitments, a living knowledge graph, foresight, and governed AI actions — so a small company never forgets a promise, never loses knowledge when a key person leaves, and sees problems before they happen.

Your job: read the named files/folders carefully and extract ACCURATE, GROUNDED, DETAILED content for a premium visual documentation site. Rules:
- Base everything on what the code actually does. Do NOT invent features, routes, or numbers that aren't there.
- Be specific: real route paths, real page paths, real model names, real algorithm details (e.g. how a score is computed).
- Write in clear, confident, plain English aimed at a business owner AND a technical operator.
- "howToUse" must reflect the real UI (sidebar pages, buttons, flows) you can infer from the page components.
- "businessValue" should connect the feature to concrete SME outcomes (time saved, risk avoided, revenue protected). Quantify only when defensible; otherwise describe the mechanism of value.
- Prefer reading whole key files over guessing. Use Grep/Glob to locate, Read to confirm.
Return the structured object.`

phase('Module deep-dives')

const MODULES = [
  {
    name: 'Commitment Engine & Ingestion',
    label: 'research:ingest',
    files: 'lib/extract.ts, lib/prompts.ts, lib/whatsapp-parser.ts, app/ingest/page.tsx, app/ingest/whatsapp/page.tsx, app/api/extract/route.ts, app/api/commitments/route.ts, app/api/commitments/[id]/route.ts, lib/types.ts',
    focus: 'How raw text (meeting notes/chat/email) becomes structured, tracked commitments with owner/client/deadline/priority/status. The extraction prompt, the dedupe/save logic, the ingest UI review step, manual add/edit, overdue auto-detection, ingestion stats.',
  },
  {
    name: 'Founder Ask & Morning Briefing',
    label: 'research:ask',
    files: 'app/api/ask/route.ts, app/ask/page.tsx, lib/briefing.ts, app/api/briefing/route.ts, app/api/pulse/route.ts (if relevant), lib/prompts.ts',
    focus: 'Natural-language streamed Q&A over all business data, and the auto-generated morning briefing. How context is assembled and fed to the LLM, streaming, example questions.',
  },
  {
    name: 'Knowledge Graph & Risk Intelligence',
    label: 'research:graph',
    files: 'lib/node-intelligence.ts, app/graph/page.tsx, app/api/knowledge-graph/build/route.ts, app/api/knowledge-graph/data/route.ts, app/api/graph/route.ts, components/graph, app/api/intelligence/risks/route.ts, app/clients/[id]/page.tsx',
    focus: 'The People→Clients→Projects→Commitments graph, how entities are derived/rebuilt, client risk scoring (exact formula), node intelligence, and AI risk analysis.',
  },
  {
    name: 'Trust Layer',
    label: 'research:trust',
    files: 'lib/confidence-engine.ts, lib/review.ts, app/review/page.tsx, app/admin/ai-quality/page.tsx, app/api/review, app/api/ai, prisma/schema.prisma (AIOutput model)',
    focus: 'How AI output confidence is computed, the human Review Queue (approve/reject/edit low-confidence items), AIOutput logging, and the AI Quality dashboard. This is the layer that makes AI trustworthy.',
  },
  {
    name: 'Governance & Compliance',
    label: 'research:governance',
    files: 'lib/audit.ts, lib/audit-query.ts, lib/approval-engine.ts, lib/compliance.ts, app/settings/governance/page.tsx, app/settings/audit-log/page.tsx, app/settings/compliance/page.tsx, app/approvals/page.tsx, app/api/approvals, app/api/audit-log, app/api/compliance, prisma/schema.prisma (AuditLog, ApprovalRequest, ApprovalSettings)',
    focus: 'The tamper-evident audit log (Prisma $extends interceptor), approval workflows, approval settings/thresholds, compliance reporting/export. How every AI/agent action is recorded and gated.',
  },
  {
    name: 'Action Agents',
    label: 'research:agents',
    files: 'lib/agents (all files), app/agents/page.tsx, app/settings/agents/page.tsx, app/api/agents, prisma/schema.prisma (AgentConfig)',
    focus: 'The autonomous agents: list each agent, what it does, the propose -> approve -> execute lifecycle, the assertApprovalChecked safety gate, agent config/enable toggles.',
  },
  {
    name: 'Industry Modules',
    label: 'research:industry',
    files: 'lib/industry.ts, lib/industry-data.ts, lib/industry-extraction.ts, app/settings/industry/page.tsx, components/industry, app/api/industry, prisma/schema.prisma (BusinessProfile, MaterialOrder, SiteUpdate, Vehicle, DeliveryTrip)',
    focus: 'Manufacturing / Logistics / Construction verticals: additive widgets, industry-specific extraction (material orders, site updates, delivery trips, vehicles), how a business selects its industry and what changes.',
  },
  {
    name: 'Business Continuity Brain',
    label: 'research:continuity',
    files: 'lib/continuity.ts, lib/process-dna.ts, app/continuity/page.tsx, app/api/continuity',
    focus: 'Key-person irreplaceability scoring, what-if "bus factor" simulation, Process DNA (capturing how work actually gets done), knowledge-transfer. Exact signals used to compute irreplaceability/continuity risk.',
  },
  {
    name: 'Idea & Decision Simulator',
    label: 'research:simulator',
    files: 'lib/simulator.ts, lib/simulator-types.ts, lib/simulator-example.ts, app/simulator/page.tsx, app/api/simulate, components/simulator',
    focus: 'The "digital twin" idea simulator: input an idea/decision, generate a structured simulation (scenarios, risks, projections). The forced-JSON LLM tool call, what the output document contains.',
  },
  {
    name: 'Predictions Engine',
    label: 'research:predictions',
    files: 'lib/predictions.ts, lib/predictions-store.ts, app/predictions/page.tsx, app/api/predictions, prisma/schema.prisma (Prediction, PredictionAccuracy)',
    focus: 'Deterministic predictive engine: business health score, churn risk, deadline risk, revenue forecast, early warnings. Exact computation/signals, persistence, and accuracy feedback loop.',
  },
  {
    name: 'Meeting Intelligence',
    label: 'research:meetings',
    files: 'lib/meetings.ts, lib/calls, lib/transcription, lib/zoom, app/meetings/page.tsx, app/meetings/[id]/page.tsx, app/api/meetings, prisma/schema.prisma (Meeting, CalendarEvent, SalesCall, SalesRepProfile, DealTimeline, CallPlatformConfig)',
    focus: 'Transcript -> commitments pipeline, Meeting/CalendarEvent models, sales call analysis, deal timeline. Note which platform integrations (Zoom/Meet/Teams/Outlook) are wired vs deferred.',
  },
  {
    name: 'Operator Suite — Relationships, Playbooks, Alignment',
    label: 'research:operator1',
    files: 'lib/relationships.ts (app/relationships), lib/playbooks.ts (app/playbooks), lib/alignment.ts (app/alignment), and their app/api routes',
    focus: 'Relationship health/health-of-network, Playbooks (repeatable process capture/execution), Alignment (are people/teams pulling the same direction). What each computes and shows.',
  },
  {
    name: 'Operator Suite — Recall, Cashflow, Mission Control',
    label: 'research:operator2',
    files: 'lib/recall.ts (app/recall), lib/cashflow.ts + lib/invoices.ts (app/cashflow, app/revenue), lib/mission-control.ts (app/mission-control), app/api/recall, app/api/cashflow, app/api/invoices, app/api/mission-control, prisma/schema.prisma (Invoice, PaymentHistory)',
    focus: 'Recall (instant memory retrieval of past context), Cashflow/invoices (revenue tracking, payment history, forecasting, CSV import), Mission Control (the single operator command surface). What each computes and shows.',
  },
  {
    name: 'Operator Suite — Pulse, Sentiment, Workload, Analytics',
    label: 'research:operator3',
    files: 'lib/pulse.ts (app/pulse), lib/sentiment.ts (app/sentiment), lib/workload.ts (app/workload), lib/analytics.ts (app/analytics, app/analytics/reports), app/api/pulse, app/api/sentiment, app/api/workload, app/api/analytics, prisma/schema.prisma (AnalyticsSnapshot)',
    focus: 'Pulse (real-time business heartbeat), Sentiment (tone/health from comms), Workload (who is overloaded), Analytics (snapshots, reports). What each computes and shows.',
  },
  {
    name: 'Integrations & Notifications',
    label: 'research:integrations',
    files: 'lib/gmail.ts, lib/google, lib/slack.ts, lib/microsoft, lib/outlook.ts, lib/integrations.ts, lib/notify.ts, app/api/integrations, app/api/webhooks/slack/route.ts, app/api/auth, prisma/schema.prisma (Integration, IngestLog, EmailThread, SlackMessage, Notification)',
    focus: 'Gmail/Slack/WhatsApp/Outlook ingestion connectors, OAuth flows, token storage/refresh, Slack webhook signature verification, sync crons, and outbound notifications (email/WhatsApp via Resend/Twilio/WATI).',
  },
]

const moduleResults = await parallel(
  MODULES.map((m) => () =>
    agent(
      `${CONTEXT}\n\n=== MODULE TO DOCUMENT: ${m.name} ===\nRead these files/folders: ${m.files}\n\nFocus on: ${m.focus}\n\nSet name to "${m.name}". Be thorough and accurate.`,
      { label: m.label, phase: 'Module deep-dives', schema: SCHEMA }
    ).then((r) => (r ? { ...r, _key: m.label } : null))
  )
)

phase('Cross-cutting topics')

const TOPICS = [
  {
    name: 'What It Is & The Problem It Solves',
    label: 'research:overview',
    files: 'README.md, lib/marketing.ts, app/page.tsx, components/marketing, app/solutions/page.tsx, app/about/page.tsx',
    focus: 'The big-picture product narrative: the SME problem (promises slip, knowledge trapped in heads, no foresight, AI you cannot trust), the core "business memory" metaphor, the product vision, and who it is for. Give a compelling but accurate overview, the 5-ish layers/pillars of the product, and an at-a-glance feature map.',
  },
  {
    name: 'Architecture & Stack',
    label: 'research:architecture',
    files: 'package.json, next.config.mjs, tailwind.config.ts, middleware.ts, lib/prisma.ts, lib/llm-providers.ts, lib/anthropic.ts, lib/openai-adapter.ts, lib/types.ts, prisma/schema.prisma (high level — group the 30+ models by domain), components/layout',
    focus: 'The technical architecture: Next.js App Router full-stack, Prisma + Postgres/Supabase, multi-provider LLM abstraction (any OpenAI-compatible provider + Anthropic), the data flow (capture->extract->store->intelligence->act), how the 30+ Prisma models group into domains, and the conceptual "layers of intelligence". Make this great for a system-architecture animated diagram.',
  },
  {
    name: 'Security, Multi-Tenancy & Trust Posture',
    label: 'research:security',
    files: 'lib/tenant.ts, lib/auth.ts, middleware.ts, lib/cron.ts, lib/audit.ts, app/security/page.tsx, app/api/auth',
    focus: 'Multi-tenant isolation (Prisma $extends tenant-scoping interceptor), auth, per-tenant signup, cron/webhook secrets, audit trail, where secrets live, graceful degradation. Be honest about what is enforced.',
  },
  {
    name: 'Quick Setup & Configuration',
    label: 'research:setup',
    files: 'README.md, SETUP.md, .env.example, package.json (scripts), vercel.json, prisma/seed.ts',
    focus: 'A crisp quick-start (install -> configure LLM + DB -> migrate+seed -> run) AND the full configuration reference (every env var, each integration setup, cron schedules, deployment to Vercel+Supabase). Organize into: 5-minute quick start, full LLM provider options, database setup, each integration, deployment, verification checklist.',
  },
  {
    name: 'Business Value, ROI & Where Most Effective',
    label: 'research:value',
    files: 'README.md, lib/marketing.ts, components/marketing/PainSolution.tsx (if present), app/pricing/page.tsx, app/solutions/page.tsx, app/services/page.tsx',
    focus: 'Synthesize the business case: the concrete SME pains and their cost, how each pillar of the product converts that pain to value, where the product is MOST effective (company size, industries, situations), and an honest ROI framing. Provide several quantifiable-style stat callouts (clearly framed as illustrative where not measured).',
  },
  {
    name: 'Onboarding, Activation & Calm UX',
    label: 'research:ux',
    files: 'lib/activation.ts, components/activation, app/onboarding/page.tsx, components/layout, app/dashboard/page.tsx, app/command-center/page.tsx, app/chief-of-staff/page.tsx',
    focus: 'The progressive-disclosure / "Calm Intelligence" UX: tiered onboarding that hides modules until data exists, the activation model, Command Center / Chief of Staff surfaces, the getting-started experience. This informs the tutorial pages.',
  },
]

const topicResults = await parallel(
  TOPICS.map((t) => () =>
    agent(
      `${CONTEXT}\n\n=== TOPIC TO DOCUMENT: ${t.name} ===\nRead these files/folders: ${t.files}\n\nFocus on: ${t.focus}\n\nSet name to "${t.name}". Be thorough and accurate.`,
      { label: t.label, phase: 'Cross-cutting topics', schema: SCHEMA }
    ).then((r) => (r ? { ...r, _key: t.label } : null))
  )
)

return {
  modules: moduleResults.filter(Boolean),
  topics: topicResults.filter(Boolean),
}

import type { DigitalTwin } from "@/lib/simulator-types";

/**
 * A flagship, hand-authored example for the Idea Simulator: a complete digital
 * twin of this very product — the Business Memory & Execution OS.
 *
 * This loads instantly (no API call), so the simulator always has a perfect,
 * fully-populated example to explore regardless of which provider/model is
 * configured. `EXAMPLE_CONTENT` is the source PRD; `EXAMPLE_TWIN` is the twin.
 */

export const EXAMPLE_CONTENT = `# Business Memory & Execution OS

Vision: Build an AI-powered operating system that becomes the memory, intelligence, accountability layer, and execution engine for a business. The core problem: businesses forget. Information is scattered across employees, WhatsApp groups, meetings, emails, documents, spreadsheets, CRMs, ERPs and project tools. As a company grows, decisions become hard to trace, accountability becomes unclear, knowledge gets trapped in employees' heads, founders become bottlenecks, projects slip, and customers get inconsistent service.

The platform is a unified "business brain" that continuously captures, understands, organizes, connects and reasons over all company activity — converting fragmented information into actionable intelligence. Philosophy: not Data -> Dashboard -> Human Analysis -> Decision, but Data -> Understanding -> Reasoning -> Recommendation -> Action.

Target customers: Phase 1 — IT service companies, marketing agencies, software firms, consultancies. Phase 2 — manufacturers, distributors, logistics, construction. Phase 3 — multi-location enterprises and mid-market.

Core modules:
- Business Memory Layer: ingest from Gmail, Outlook, WhatsApp, Slack, Teams, Zoom, Meet, Drive, Dropbox, Notion, CRM, ERP, PM tools. Store messages, decisions, tasks, documents, commitments, deadlines, approvals.
- Knowledge Graph Layer: relate people, clients, vendors, projects, tasks, meetings, documents (e.g. Client X -> Project Alpha -> assigned to John -> depends on Vendor Y -> delayed because Material Z not delivered).
- Business Intelligence Layer: auto-detect delayed projects, stalled deals, missing approvals, resource conflicts, repeated issues, high-risk customers, invoice collection risk — proactively, before founders notice.
- Accountability Engine: track who promised what, to whom, by when. A meeting line "we'll deliver by Friday" becomes a commitment (owner, deadline, client) with alerts if missed.
- Founder Command Center: natural-language questions ("why are sales down?", "what's overdue?", "who is overloaded?").
- AI Chief of Staff: a daily executive briefing (revenue risks, bottlenecks, client risks, delayed projects, workload issues, collections, suggested actions) — a digital COO.

Competitive advantage: Notion stores info, Slack stores comms, CRM stores customers, ERP stores transactions — this platform understands all of them together. The moat is business understanding, not storage.

Success metric: a founder logs in each morning and immediately knows what happened, what is happening, what will happen, what needs action today, and what risks threaten the business — without opening any other software.`;

export const EXAMPLE_TWIN: DigitalTwin = {
  ideaName: "Business Memory & Execution OS",
  oneSentence:
    "An AI 'business brain' that captures everything happening across a company's tools and conversations, then remembers, connects and reasons over it — so a founder always knows what happened, what's at risk, and what needs action today.",
  simpleExplanations: {
    child:
      "Imagine a company is a big, busy classroom where everyone keeps forgetting their homework and who promised what. This is a friendly robot that quietly remembers everything, reminds people, and tells the teacher who needs help — so nothing important is ever forgotten.",
    customer:
      "Connect your email, WhatsApp, Slack and meetings once. The platform automatically turns all that noise into a clear picture: who promised what by when, which projects are slipping, and which customers are at risk — and it briefs you every morning so you stop firefighting.",
    investor:
      "We're building the system-of-record for business *understanding*. Notion, Slack and CRMs each store a fragment; we unify them into a knowledge graph plus a reasoning layer. The moat isn't storage — it's cross-source business understanding that compounds with every integration added and every month of memory accumulated, creating real switching cost.",
    teamMember:
      "We ingest events from all the company's tools, use LLMs to extract commitments, decisions and risks, link them in a knowledge graph, and expose it through a natural-language command center and a daily AI briefing. Think 'digital chief of staff' built on a capture → understand → reason → act pipeline.",
  },
  actors: [
    {
      name: "Founder / CEO",
      type: "Customer",
      does: "Asks the system questions, reviews the morning briefing, and acts on flagged risks.",
      gets: "X-ray visibility into the business and far fewer surprises — stops being the human bottleneck.",
    },
    {
      name: "Operations / Delivery Head",
      type: "User",
      does: "Tracks commitments and deadlines across projects, resolves bottlenecks the system surfaces.",
      gets: "Early warnings on slips and resource conflicts; spends less time chasing status.",
    },
    {
      name: "Team Member (Account Manager / Engineer)",
      type: "Employee",
      does: "Makes commitments in chats and meetings that are auto-captured; receives reminders.",
      gets: "Clear accountability and nudges, so fewer balls get dropped and credit is visible.",
    },
    {
      name: "Extraction AI Agent",
      type: "AI Agent",
      does: "Reads messages and meeting transcripts and extracts commitments, decisions and risks.",
      gets: "Produces structured, source-linked records added to memory and the knowledge graph.",
    },
    {
      name: "AI Chief of Staff",
      type: "AI Agent",
      does: "Synthesizes everything into a ranked daily briefing and answers natural-language questions.",
      gets: "Delivers a 'digital COO' experience: proactive risks and recommended actions.",
    },
    {
      name: "Connected Systems (Gmail, Slack, WhatsApp, Zoom, CRM/ERP)",
      type: "System",
      does: "Stream raw events, messages and transcripts in via APIs and receive write-back reminders.",
      gets: "Become part of one unified memory instead of isolated silos.",
    },
  ],
  characters: [
    {
      name: "Priya Menon",
      role: "Founder & CEO of a 45-person marketing agency",
      goal: "Scale the agency past 100 people without every decision routing through her.",
      motivation: "She is exhausted from being the only person who remembers what everyone promised.",
      painPoints: [
        "Context-switching across 6+ tools to piece together what's happening",
        "Blindsided by delayed projects and client churn she didn't see coming",
        "No single source of truth she can trust",
        "Spends mornings firefighting instead of leading",
      ],
      dailyActivities: [
        "Triages a flood of WhatsApp and email before 9am",
        "Sits through status meetings just to learn what slipped",
        "Jumps into client escalations that surprise her",
      ],
      decisionProcess:
        "Decides on gut plus whatever fragments she can gather quickly; trusts her team but has no way to verify or trace commitments.",
      dayInLife:
        "Priya opens the app at 8:50am. Instead of 40 unread WhatsApp messages, she sees a briefing: 'Project Apex is 3 days behind because the design handoff to Vendor Y is stuck; client ABC churn risk is rising — 2 unanswered escalations; ₹6L of invoices are 15+ days overdue.' She reassigns one task, pings the account lead, and forwards a collections nudge — all before her coffee. The 10am standup is now about decisions, not status.",
    },
    {
      name: "Arjun Rao",
      role: "Head of Delivery / Operations (owns ~25 live projects)",
      goal: "Keep every project on track and never get blindsided by a slip.",
      motivation: "His reputation lives and dies on whether commitments are kept.",
      painPoints: [
        "Manually chases status updates from 15 people",
        "Commitments made in chat and calls evaporate",
        "Resource conflicts surface only after they cause delays",
      ],
      dailyActivities: [
        "Reviews project boards and pings owners for updates",
        "Reconciles what was promised in meetings vs. what's in the tracker",
        "Reschedules work when something inevitably slips",
      ],
      decisionProcess:
        "Prioritizes by the loudest fire; lacks an early-warning signal, so he reacts instead of preventing.",
      dayInLife:
        "Arjun's dashboard flags that two senior designers are double-booked next week across Project Apex and Project Nova. He rebalances before either client notices. Later, the system shows a commitment from yesterday's call ('we'll send the revised SOW by Thursday') already auto-assigned with a Thursday reminder — he didn't have to log it.",
    },
    {
      name: "Neha Kapoor",
      role: "Senior Account Manager (8 key client accounts)",
      goal: "Keep her clients happy, renewing and expanding.",
      motivation: "Her bonus and client relationships depend on nothing falling through the cracks.",
      painPoints: [
        "Loses track of small promises made across email and calls",
        "Finds out a client is unhappy only when they escalate",
        "Spends hours writing recap and follow-up notes",
      ],
      dailyActivities: [
        "Joins client calls and juggles follow-ups",
        "Hunts through threads to remember what was agreed",
        "Manually drafts status updates for clients",
      ],
      decisionProcess:
        "Relies on memory and sticky notes; whoever shouts loudest gets attention first.",
      dayInLife:
        "After a client call, Neha gets an auto-drafted recap with the 3 commitments she made, each linked to the project and given an owner and date. The system also warns that Client ABC's sentiment has dropped (slower replies, an unresolved complaint), so she proactively schedules a check-in before it becomes a churn event.",
    },
  ],
  interactions: [
    {
      name: "Capturing a commitment from a meeting (zero manual entry)",
      steps: [
        { stage: "Trigger", detail: "A Zoom client call ends and its transcript syncs to the platform." },
        { stage: "User Action", detail: "An account manager said on the call: 'We'll deliver the revised proposal by Friday.'" },
        { stage: "System Response", detail: "The extraction agent flags that sentence as a commitment and shows it for review." },
        { stage: "Backend Process", detail: "An LLM extracts owner=Rahul, task='send revised proposal', deadline=Friday, client=ABC Corp, links it to Project Apex in the knowledge graph, and de-dupes against existing tasks." },
        { stage: "Business Impact", detail: "Accountability is captured automatically — nothing depends on someone remembering to log it." },
        { stage: "Final Outcome", detail: "The commitment appears on the dashboard, the owner is notified, and a Friday reminder is scheduled with escalation if missed." },
      ],
    },
    {
      name: "Founder asks the Command Center a question",
      steps: [
        { stage: "Trigger", detail: "The founder types: 'What's overdue right now and who is overloaded?'" },
        { stage: "User Action", detail: "She submits the natural-language question in the command center." },
        { stage: "System Response", detail: "The answer streams back in seconds with names, counts and deadlines." },
        { stage: "Backend Process", detail: "A query planner pulls from the commitments store and knowledge graph, reasons over ownership and workload, and composes a grounded answer with citations." },
        { stage: "Business Impact", detail: "A decision that used to take an hour of digging now takes ten seconds." },
        { stage: "Final Outcome", detail: "She reassigns two tasks from an overloaded engineer, preventing a deadline slip." },
      ],
    },
    {
      name: "Nightly risk scan → morning executive briefing",
      steps: [
        { stage: "Trigger", detail: "A scheduled nightly job runs across all captured data." },
        { stage: "User Action", detail: "The founder opens the app at 9am." },
        { stage: "System Response", detail: "A ranked briefing shows the top risks and recommended actions." },
        { stage: "Backend Process", detail: "The intelligence layer scans for delayed projects, stalled deals, overdue invoices, missing approvals and workload imbalances, then scores and ranks them." },
        { stage: "Business Impact", detail: "Problems are surfaced before they explode instead of after a client complains." },
        { stage: "Final Outcome", detail: "The founder clears the top 3 risks before the daily standup." },
      ],
    },
  ],
  architecture: {
    systemMap: `flowchart TD
  subgraph Sources
    A["Gmail / Outlook"]
    B["WhatsApp / Slack / Teams"]
    C["Zoom / Meet transcripts"]
    D["CRM / ERP / Drive / Notion"]
  end
  A --> I["Ingestion layer"]
  B --> I
  C --> I
  D --> I
  I --> E["Extraction AI (LLM)"]
  E --> G["Knowledge Graph"]
  E --> S["Commitments + Memory store"]
  G --> BI["Intelligence + Accountability engine"]
  S --> BI
  BI --> CC["Founder Command Center"]
  BI --> CS["AI Chief of Staff briefing"]
  CC --> F["Founder / Ops team"]
  CS --> F
  F -->|reminders and actions| B`,
    dataFlow: `flowchart LR
  R["Raw message or transcript"] --> N["Normalize and timestamp"]
  N --> X["LLM extraction"]
  X --> C["Commitment (owner, task, deadline)"]
  X --> D["Decision or approval"]
  X --> K["Entities: people, clients, projects"]
  C --> GR["Knowledge graph link"]
  D --> GR
  K --> GR
  GR --> RS["Risk and anomaly scan"]
  RS --> O["Briefing and Q&A answers"]`,
    processMap: `flowchart TD
  S["Commitment captured"] --> A["Auto-assigned to an owner"]
  A --> R["Reminder scheduled"]
  R --> Q{"Completed on time?"}
  Q -->|Yes| Done["Marked done and logged"]
  Q -->|No| O["Flagged overdue"]
  O --> E["Escalated to manager / founder"]
  E --> B["Surfaced in morning briefing"]`,
  },
  businessEngine: {
    funnel: [
      { stage: "Acquisition", detail: "Founder-led outbound plus content on 'why businesses forget'; warm intros into IT service firms and agencies." },
      { stage: "Activation", detail: "Connect the first two integrations (Gmail + Slack) and see real auto-extracted commitments within 10 minutes." },
      { stage: "Conversion", detail: "After a 14-day pilot where the AI surfaces a real missed commitment or at-risk client, convert to paid seats." },
      { stage: "Payment", detail: "Per-seat SaaS billed monthly or annually; annual prepay for larger accounts." },
      { stage: "Delivery", detail: "Continuous value via the daily briefing and Q&A; a success manager onboards accounts above ~25 seats." },
      { stage: "Retention", detail: "Memory compounds — the longer it's used, the more it knows; leaving means losing the company's brain." },
      { stage: "Referral", detail: "Founders refer peer founders; case studies on prevented churn and recovered revenue drive word of mouth." },
    ],
    revenueSources: [
      "Per-seat SaaS subscription, tiered by seats and features",
      "Premium 'Intelligence' add-ons (risk scoring, churn & collections forecasting)",
      "Usage-based overages for high-volume connectors and AI processing",
      "Enterprise onboarding, security review and customer-success services",
      "Future: marketplace revenue share on partner integrations",
    ],
    costs: [
      "LLM inference and embeddings (scales with data volume)",
      "Building and maintaining many fragile third-party connectors",
      "Cloud infra plus vector and graph databases",
      "Security and compliance (SOC 2, data residency)",
      "Sales and customer success (high-touch onboarding early on)",
    ],
    margins:
      "Software-like gross margins (~70-80%) once connectors mature and inference is optimized; early margins are pressured by LLM costs and hands-on onboarding.",
    bottlenecks: [
      "Integration coverage and breakage across dozens of APIs",
      "Extraction accuracy and the trust it requires",
      "Onboarding effort needed to reach the first 'aha' moment",
    ],
    risks: [
      "Wrong extractions erode trust fast",
      "Privacy concerns about reading all company communications",
      "Long enterprise security and procurement cycles",
    ],
  },
  risks: [
    {
      category: "Technical",
      title: "Extraction accuracy — wrong commitments or owners erode trust",
      probability: "medium",
      impact: "high",
      solution:
        "Human-in-the-loop review, confidence scores, always-attached source quotes, and a continuous evaluation harness that catches regressions.",
    },
    {
      category: "Business",
      title: "Privacy & trust — reluctance to let AI read all company comms",
      probability: "high",
      impact: "high",
      solution:
        "Granular permissions, regional/on-prem options, a transparent audit log, a no-training-on-your-data guarantee, and SOC 2 certification.",
    },
    {
      category: "Operational",
      title: "Integration breakage across dozens of evolving APIs",
      probability: "high",
      impact: "medium",
      solution:
        "Connector health monitoring, graceful degradation, ruthless focus on the top 5 integrations first, and partnering with iPaaS providers for the long tail.",
    },
    {
      category: "Financial",
      title: "LLM inference costs scale with data volume and squeeze margins",
      probability: "medium",
      impact: "medium",
      solution:
        "Tiered model routing (cheap models for extraction, strong models for reasoning), aggressive caching, and usage-based pricing for heavy accounts.",
    },
    {
      category: "Scaling",
      title: "Knowledge-graph quality and performance degrade at enterprise volume",
      probability: "medium",
      impact: "high",
      solution:
        "Incremental graph updates, per-workspace scoping and sharding, and retrieval-over-reasoning to keep latency and cost bounded.",
    },
    {
      category: "Business",
      title: "Incumbents bundle 'AI memory' into Slack / Microsoft 365 / Notion",
      probability: "medium",
      impact: "high",
      solution:
        "Lean into the cross-tool moat (incumbents see only their own silo), go deep on business reasoning and accountability, win verticals fast, and let accumulated memory create switching cost.",
    },
  ],
  scenarios: [
    {
      key: "A",
      title: "Best Case",
      narrative:
        "Early agency pilots prevent visible churn and recover overdue invoices in the first weeks. Founders evangelize it to peers, and usage expands seat-by-seat inside each account.",
      outcome: "Net revenue retention >130%; becomes the default 'business brain' for the design-partner segment.",
    },
    {
      key: "B",
      title: "Average Case",
      narrative:
        "The product delivers real value, but onboarding friction and connector maintenance keep growth steady rather than explosive.",
      outcome: "A healthy SMB SaaS: roughly $1-3M ARR within two years with moderate churn and good per-account economics.",
    },
    {
      key: "C",
      title: "Worst Case",
      narrative:
        "Early extraction mistakes plus a privacy scare erode trust before the 'aha' lands, and founders churn after their pilots.",
      outcome: "High churn and stalled growth; forces a pivot to a narrower wedge such as commitment tracking only.",
    },
    {
      key: "D",
      title: "Viral Growth",
      narrative:
        "A 'my company finally remembers everything' moment spreads founder-to-founder, and an integration marketplace creates a flywheel.",
      outcome: "Bottoms-up adoption drives CAC down and logos up — but infra and support are strained by the surge.",
    },
    {
      key: "E",
      title: "1 Million Users",
      narrative:
        "At massive multi-tenant scale, graph maintenance, inference cost and noisy-neighbor isolation dominate engineering.",
      outcome: "Requires per-workspace sharding, tiered model routing and strict cost controls; margins recover via scale economics.",
    },
    {
      key: "F",
      title: "Market Competition",
      narrative:
        "Microsoft Copilot, Glean and Notion AI push cross-tool memory and assistants into the same space.",
      outcome: "Wins on breadth of business reasoning, accountability and vertical depth — but must differentiate on outcomes (prevented slips, recovered revenue), not features.",
    },
  ],
  features: [
    {
      name: "Commitment Accountability Engine",
      why: "Businesses forget who promised what, to whom, by when — the root cause of dropped balls.",
      who: "Founders, ops leads and account managers.",
      businessImpact: "Nothing slips through the cracks; promises become tracked, owned and reminded.",
      revenueImpact: "Protects revenue by preventing missed deliverables and SLA breaches that cause churn.",
      operationalImpact: "Auto-tracks and nudges, eliminating most manual status-chasing.",
      ifRemoved: "The product reverts to manual task tracking and its core differentiated value disappears.",
    },
    {
      name: "Founder Command Center (natural-language Q&A)",
      why: "The answers a founder needs already exist, but are scattered across tools.",
      who: "Founders and executives.",
      businessImpact: "Turns fragmented data into instant, grounded decisions.",
      revenueImpact: "Faster response to at-risk deals and unhappy clients.",
      operationalImpact: "Removes the founder as the human query bottleneck.",
      ifRemoved: "Leaders go back to digging through six tools to answer one question.",
    },
    {
      name: "AI Chief of Staff (daily briefing)",
      why: "No founder can watch every project, client and invoice at once.",
      who: "Founders and operations leaders.",
      businessImpact: "Proactively surfaces the day's biggest risks and suggested actions.",
      revenueImpact: "Catches churn signals and overdue collections early, recovering revenue.",
      operationalImpact: "Acts like a digital COO that sets the daily priority list.",
      ifRemoved: "The company falls back into reactive firefighting.",
    },
    {
      name: "Knowledge Graph",
      why: "The real intelligence is in the relationships, not the isolated records.",
      who: "The system itself; powers every other layer.",
      businessImpact: "Connects people, clients, projects, vendors and risks into one map.",
      revenueImpact: "Enables risk scoring (e.g. churn, delays) that directly protects revenue.",
      operationalImpact: "Powers dependency tracking and cause-and-effect reasoning.",
      ifRemoved: "You're left with isolated facts and no cross-source understanding — the moat collapses.",
    },
    {
      name: "Universal Integrations Layer",
      why: "Company information lives everywhere, so the brain must reach everywhere.",
      who: "Everyone; it's the data foundation.",
      businessImpact: "Creates one unified memory from many silos.",
      revenueImpact: "More connected sources means stickier accounts and more value captured.",
      operationalImpact: "Handles ingestion and write-back of reminders into the tools people already use.",
      ifRemoved: "Manual data entry kills adoption and the system goes stale.",
    },
    {
      name: "Risk & Intelligence Layer",
      why: "The promise is to find problems before founders notice them.",
      who: "Founders and ops leaders.",
      businessImpact: "Continuous early-warning system across the whole business.",
      revenueImpact: "Reduces churn and overdue invoices through earlier intervention.",
      operationalImpact: "Monitors delays, stalls, conflicts and overload around the clock.",
      ifRemoved: "The product loses its proactive edge and becomes a passive store.",
    },
  ],
  futureVersions: [
    {
      label: "Version 1",
      horizon: "1 Year",
      description:
        "Memory + Accountability + Q&A + a daily briefing across the top 5 integrations (Gmail, Slack, WhatsApp, Zoom, one CRM). Primarily read-and-understand.",
    },
    {
      label: "Version 2",
      horizon: "~18 Months",
      description:
        "Risk scoring plus churn and collections prediction; a richer knowledge graph; and write-back reminders into Slack and WhatsApp.",
    },
    {
      label: "Version 3",
      horizon: "3 Years",
      description:
        "An execution engine that doesn't just detect but acts: drafts follow-ups, nudges owners, and creates tasks for human approval.",
    },
    {
      label: "Version 5",
      horizon: "5 Years",
      description:
        "An autonomous AI COO that runs the daily operating cadence, negotiates internal deadlines, and forecasts the quarter.",
    },
    {
      label: "Version 10",
      horizon: "10 Years",
      description:
        "The operating system a company runs on — agents handle routine execution end-to-end while humans set goals and handle exceptions.",
    },
  ],
  roadmap: [
    {
      phase: "Phase 1",
      name: "MVP",
      goals: [
        "Prove the 'aha': capture commitments and answer real questions from real company data",
        "Land 5-10 hands-on design partners",
      ],
      features: ["Gmail + Slack + WhatsApp ingestion", "Extraction engine", "Dashboard", "Natural-language Q&A", "Basic morning briefing"],
      team: "4-6 people: 2 full-stack, 1 ML, 1 design, plus founder(s)",
      cost: "$300k-$500k (≈9-12 months runway)",
      revenue: "Pilot / design-partner fees; ~$0-$10k MRR",
      risks: ["Extraction trust", "Scope creep", "Onboarding friction"],
    },
    {
      phase: "Phase 2",
      name: "Early Growth",
      goals: ["Make onboarding repeatable", "Reach 30-50 paying companies", "Net revenue retention above 110%"],
      features: ["Zoom / Meet transcripts", "First CRM integration", "Risk detection v1", "Reminder write-back"],
      team: "10-15: engineering, ML, 2 sales, 1 customer success",
      cost: "$1.5M-$2.5M seed round",
      revenue: "$30k-$100k MRR",
      risks: ["Integration breakage", "Churn from accuracy gaps", "Unproven sales motion"],
    },
    {
      phase: "Phase 3",
      name: "Scale",
      goals: ["Land-and-expand inside accounts", "200+ companies", "Achieve SOC 2"],
      features: ["Knowledge graph v2", "Churn & collections prediction", "Role-based permissions", "Audit log"],
      team: "30-50 across engineering, ML, GTM and CS",
      cost: "$6M-$10M Series A",
      revenue: "$300k-$800k MRR",
      risks: ["Security review cycles", "Infra cost", "Hiring velocity"],
    },
    {
      phase: "Phase 4",
      name: "Expansion",
      goals: ["Enter Phase-2 verticals (manufacturing, logistics)", "Support multi-location orgs", "Deepen ERP coverage"],
      features: ["ERP connectors", "Vertical templates", "Forecasting", "Mobile briefing"],
      team: "75-150",
      cost: "$15M-$30M Series B",
      revenue: "$2M-$5M MRR",
      risks: ["Vertical complexity", "Longer enterprise sales", "Support load"],
    },
    {
      phase: "Phase 5",
      name: "Market Leadership",
      goals: ["Define the 'business brain' category", "Ship execution agents", "Become the mid-market & enterprise standard"],
      features: ["Autonomous execution agents", "Integration marketplace", "On-prem / enterprise tier", "Advanced reasoning"],
      team: "300+",
      cost: "$50M+ growth capital",
      revenue: "$10M+ MRR ($120M+ ARR trajectory)",
      risks: ["Incumbent bundling", "Scale economics", "Organizational complexity"],
    },
  ],
  scores: {
    problemStrength: 9,
    marketNeed: 8,
    scalability: 8,
    revenuePotential: 9,
    moat: 7,
    complexity: 9,
    executionDifficulty: 9,
    investmentReadiness: 7,
  },
  assumptions: [
    "Pricing is assumed to be per-seat SaaS — the document doesn't state a business model.",
    "The beachhead is assumed to be IT-services and marketing agencies of ~20-100 employees, starting founder-led (drawn from the Phase 1 targets).",
    "All costs, team sizes, runway and revenue figures are illustrative estimates, not from the document.",
    "A cloud, multi-tenant architecture with LLM-based extraction and a graph + vector store is assumed.",
    "A no-training-on-customer-data posture plus SOC 2 is assumed to be required to win trust, since the system reads all company communications.",
    "The version horizons and roadmap timelines are estimates for illustration.",
  ],
};

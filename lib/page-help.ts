/**
 * Per-page help content for the "?" button in the header.
 *
 * Every product page gets a curated walkthrough — WHAT the page is, WHO it's
 * for, WHY it matters, and HOW to use it step by step — so a first-time user can
 * understand any screen without leaving it. Keyed by route; `helpFor()` resolves
 * the best match (exact, then the closest parent route for dynamic/nested pages),
 * falling back to a generic entry so the button always works.
 */

export interface PageHelp {
  title: string;
  /** One or two sentences: what this page actually is. */
  what: string;
  /** Who should use it (and at which progressive-disclosure tier, when relevant). */
  who: string;
  /** The real pain it removes — why it's worth your attention. */
  why: string;
  /** Step-by-step: how to get value from it. */
  how: string[];
  /** Optional pro tip. */
  tip?: string;
}

const HELP: Record<string, PageHelp> = {
  "/command-center": {
    title: "Command Center",
    what: "Your daily home base: a live status hero (red / amber / green by your data), today's priorities (overdue first), a rail of pending agent decisions, live alerts, and quick actions — the whole business at a glance.",
    who: "The founder or owner starting their day. Visible from day one (Tier 0).",
    why: "Instead of opening ten tools to find out what's on fire, you see what needs you, what needs a decision, and what to do next on one screen.",
    how: [
      "Open it first thing each morning.",
      "Read the status hero — red means something is already overdue.",
      "Work the 'Today's priorities' list top-down.",
      "Clear the 'Needs your decision' rail (pending agent proposals).",
      "Use the quick actions to capture or jump anywhere.",
    ],
    tip: "Leave it open on a second screen — it refreshes itself.",
  },
  "/dashboard": {
    title: "Dashboard",
    what: "The live list of every tracked commitment — owner, client, deadline, priority, status — with overdue items auto-flagged, plus the morning briefing and any business risks detected.",
    who: "Anyone tracking who owes what to whom. Tier 1.",
    why: "Promises slip when they live only in people's heads. This is the single source of truth that never forgets one.",
    how: [
      "Read the morning-briefing card at the top.",
      "Click 'Show overdue' to triage what's late.",
      "Click any commitment to edit its owner, deadline or status.",
      "Mark items done as work completes — overdue clears itself.",
    ],
  },
  "/ingest": {
    title: "Capture commitments",
    what: "Paste any meeting note, email or chat and the AI extracts every promise into a structured commitment — owner, task, client, deadline and priority.",
    who: "Everyone — this is the front door of the product. Tier 0.",
    why: "No data-entry project: the communication you already produce becomes tracked, owned accountability in a single paste.",
    how: [
      "Pick a source tab (Meeting / Email / WhatsApp / Manual).",
      "Paste your text — or click 'Try with sample notes'.",
      "Click 'Extract Commitments'.",
      "Fix any field inline and delete anything that isn't a real promise.",
      "Save & view it on the Dashboard.",
    ],
    tip: "Write who + what + by-when ('Rahul will send the proposal to Acme by Thursday') for the highest confidence score.",
  },
  "/ingest/whatsapp": {
    title: "WhatsApp import",
    what: "Upload exported WhatsApp chat .txt files and the parser pulls commitments out of everyday messages — no API keys needed.",
    who: "WhatsApp-first teams. Tier 0.",
    why: "Most SME business actually happens on WhatsApp. This turns those scattered chats into owned, tracked promises with zero setup.",
    how: [
      "In WhatsApp, export a chat 'Without media' as a .txt file.",
      "Drag up to 10 files here (max 10MB each).",
      "Watch the live per-file progress as commitments extract.",
      "Review the new items in the Review Queue / Dashboard.",
    ],
  },
  "/ask": {
    title: "Ask AI",
    what: "Ask anything about your business in plain English; answers are grounded only in your real commitments and name real owners, deadlines and counts.",
    who: "The founder who wants an answer, not a dashboard. Tier 0.",
    why: "No need to learn the app — just ask 'What's overdue right now?' or 'What did we promise Acme this week?'.",
    how: [
      "Click a suggested question or type your own.",
      "Read the streamed answer (real names, real numbers).",
      "Click a follow-up chip to keep digging.",
    ],
    tip: "Keep your Gmail / WhatsApp / Slack ingestion flowing so answers stay complete.",
  },
  "/chief-of-staff": {
    title: "AI Chief of Staff",
    what: "A proactive daily briefing in five fixed sections — Urgent, Due today, This week, Completed, and Attention needed — so you read the whole business in about 30 seconds.",
    who: "The founder, every morning. Tier 1.",
    why: "It tells you what matters before you go looking, and it's trust-filtered so unverified AI guesses never reach your plan.",
    how: [
      "Read it top-to-bottom — 🔴 Urgent first.",
      "Note the '🔎 N items pending review' footnote.",
      "Confirm those pending items in the Review Queue so they rejoin tomorrow's brief.",
    ],
    tip: "Set up email or WhatsApp delivery so the 7am briefing reaches you without opening the app.",
  },
  "/review": {
    title: "Review Queue",
    what: "Every low-confidence AI extraction (scored under 80) waits here for a human, shown with the exact source quote and a four-factor confidence breakdown.",
    who: "The owner — a few seconds a day. Tier 1.",
    why: "You get the speed of automation without ever blindly trusting a black box: anything the AI isn't sure about gets your eyes before it's trusted.",
    how: [
      "Open the lowest-confidence items first (they're sorted that way).",
      "Read the highlighted source quote and the factor breakdown.",
      "Confirm, Edit & confirm, or Reject each item.",
      "Use 'Confirm all above 70%' to clear the safe band in one click.",
    ],
  },
  "/graph": {
    title: "Knowledge Graph",
    what: "A living map of people → clients → projects → commitments, with each client's risk scored live and the ability to chat with any node in plain English.",
    who: "Anyone who wants the big picture. Tier 1.",
    why: "It shows how everything connects and which accounts are heating up — derived automatically from commitments, with no manual CRM upkeep.",
    how: [
      "Click 'Build graph' (or leave 'Live' on — it rebuilds itself).",
      "Filter to At-risk / Overdue only to cut the noise.",
      "Click a client node to open its grounded AI panel and chat.",
      "Open the biggest, pulsing red disc first — that's your most loaded account.",
    ],
  },
  "/clients": {
    title: "Clients",
    what: "Every client, derived automatically from your commitments, with a deterministic risk score and a full per-client view.",
    who: "Account owners. Tier 1.",
    why: "See which clients are loaded up and slipping toward trouble before they ever churn.",
    how: [
      "Scan the risk-sorted list.",
      "Click a client for its full timeline and AI summary.",
      "Act on anyone flagged at-risk (score ≥ 60).",
    ],
  },
  "/relationships": {
    title: "Relationship Intelligence",
    what: "A warmth score per account that flags clients going cold — with the reason behind the cooling and the suggested next move.",
    who: "Founders and account managers. Tier 2.",
    why: "It catches a cooling relationship 2–3 weeks before the client says a single word, while you can still save it.",
    how: [
      "Sort by coldest or fastest-cooling.",
      "Read the 'why' behind each warmth score.",
      "Do the suggested next move before it's too late.",
    ],
  },
  "/predictions": {
    title: "Predictive Intelligence",
    what: "Forward-looking foresight: a business-health gauge, client churn risk, deadline-miss risk, a revenue forecast and early warnings — all deterministic, each shipped with the signals that produced it.",
    who: "The owner planning ahead. Tier 2.",
    why: "See trouble 2–6 weeks early, with receipts — no black-box ML, so you can trust every number.",
    how: [
      "Read the Business Health gauge and its five components.",
      "Work the churn-vs-revenue matrix from the top-right (high risk + high money) first.",
      "Click 'Save snapshot' weekly to build a real accuracy track record for your business.",
    ],
  },
  "/continuity": {
    title: "Business Continuity Brain",
    what: "Measures key-person risk — who is irreplaceable — and simulates what breaks if someone leaves, then spawns real handover commitments.",
    who: "The owner worried about 'bus factor'. Tier 2.",
    why: "It answers the question every founder dreads — 'what happens if this person doesn't show up tomorrow?' — in clients, commitments and rupees exposed, before you lose them.",
    how: [
      "Read each person's irreplaceability score.",
      "Run a what-if simulation (30 / 60 / 90 days).",
      "Click 'Transfer' to turn the risk into tracked handover commitments.",
    ],
  },
  "/mission-control": {
    title: "Mission Control",
    what: "Fuses five engines — predictions, relationships, alignment, cashflow and playbooks — into a single OS health score and a severity-ranked 'what needs attention' feed.",
    who: "The executive overview. Tier 2.",
    why: "One pane tells you exactly what needs attention now, and every row deep-links to the module that owns it.",
    how: [
      "Read the OS health score (Thriving → Steady → Strained → Critical).",
      "Work the attention feed top-down.",
      "Click any row to jump straight to its source module.",
    ],
    tip: "Leave it open on a second screen — it auto-refreshes every 60 seconds.",
  },
  "/cashflow": {
    title: "Cashflow & Runway",
    what: "Probability-weighted collections and a 13-week cash projection, with 30 / 60 / 90-day windows and what-if scenarios.",
    who: "The owner managing money. Tier 2.",
    why: "Spot a cash squeeze weeks early — and see exactly who to chase first.",
    how: [
      "Read the 30 / 60 / 90-day windows.",
      "Check who to chase (highest probability-weighted collections).",
      "Run a scenario to stress-test your runway.",
    ],
  },
  "/revenue": {
    title: "Revenue & Invoices",
    what: "Your invoices with risk scoring, collections and import — the ground truth behind cashflow and the revenue forecast.",
    who: "Finance and the owner. Tier 1.",
    why: "Overdue invoices quietly pile up; this surfaces them and the risk that each one won't get paid.",
    how: [
      "Add invoices, or bulk-import them.",
      "Watch the risk scores flag likely-late payers.",
      "Record payments to keep every forecast accurate.",
    ],
  },
  "/analytics": {
    title: "Analytics",
    what: "Operational trends — completion rate, on-time delivery, resolution time and more — computed live from your data.",
    who: "The owner reviewing performance. Tier 1.",
    why: "Know whether the business is actually getting better or worse, not just whether it's busy.",
    how: [
      "Pick a time period.",
      "Scan the trend cards.",
      "Open Reports to build or share a custom view.",
    ],
  },
  "/meetings": {
    title: "Meeting Intelligence",
    what: "Paste or upload a transcript and get a summary, the key decisions, and tracked commitments out the other side.",
    who: "Anyone who runs meetings. Tier 1.",
    why: "Decisions and action items stop dying in notes that nobody re-reads.",
    how: [
      "Add a meeting or paste a transcript.",
      "Let it summarize and extract.",
      "Review the commitments it created.",
    ],
  },
  "/sales": {
    title: "Sales Call Intelligence",
    what: "Turns calls into commitment events with sentiment, objections and deal timelines — consequence analysis, not just call analysis.",
    who: "B2B sales teams and founders who sell. Tier 2.",
    why: "Not 'the rep talked 68% of the time' — but which promise is overdue, on which deal, worth how much.",
    how: [
      "Add a call (paste, upload, or manual entry).",
      "Review the sentiment, objections and outcome.",
      "Track the commitments it surfaces.",
    ],
  },
  "/recall": {
    title: "Recall",
    what: "Ask anything across every meeting, message, invoice and commitment — answered in plain English, with citations.",
    who: "Anyone hunting for 'what did we say about X?'. Tier 2.",
    why: "Your whole business memory becomes searchable, and the citations let you trust the answer.",
    how: [
      "Type a question across all of your data.",
      "Read the answer and click the citations to verify.",
      "Refine and ask again.",
    ],
  },
  "/playbooks": {
    title: "Agents & Playbooks",
    what: "Conditions become proposed actions ('if an invoice is 5 days overdue → draft a reminder') that flow through human approval.",
    who: "The owner automating routine follow-ups. Tier 2.",
    why: "Routine nudges happen on time without you having to remember them — but never without your sign-off.",
    how: [
      "Review the available playbooks.",
      "Run one to preview exactly what it would propose.",
      "Approve its proposals in the Approvals inbox.",
    ],
  },
  "/alignment": {
    title: "Alignment",
    what: "Shows where the team is (and isn't) pulling in the same direction — shared priorities versus drift.",
    who: "Founders and team leads. Tier 2.",
    why: "Misalignment is invisible until a deliverable is dropped; this surfaces it early.",
    how: [
      "Review the alignment signals.",
      "Spot drift between owners and priorities.",
      "Re-assign or clarify ownership.",
    ],
  },
  "/workload": {
    title: "Team Load",
    what: "Who's overloaded, where the deadline crunch is, and how to rebalance the work.",
    who: "The owner or manager. Tier 2.",
    why: "Burnout and missed deadlines come from invisible overload — this makes it visible.",
    how: [
      "Scan the load per person.",
      "Spot the upcoming crunch window.",
      "Reassign work to rebalance.",
    ],
  },
  "/sentiment": {
    title: "Tone Radar",
    what: "Reads the emotional layer of your communications to catch frustration early.",
    who: "Account owners. Tier 2.",
    why: "Tone cools before words do — catch it before it becomes a complaint.",
    how: [
      "Review the tone per client or thread.",
      "Open anything trending negative.",
      "Reach out before it escalates.",
    ],
  },
  "/pulse": {
    title: "Pulse",
    what: "A quick, real-time read of business activity and momentum.",
    who: "The owner who wants a heartbeat. Tier 2.",
    why: "A fast 'is everything still moving?' check without a full dashboard dive.",
    how: ["Glance at the live pulse.", "Drill into anything that looks unusual."],
  },
  "/agents": {
    title: "Agents",
    what: "Your five action agents and their recent activity — what they proposed, executed or skipped.",
    who: "The owner overseeing automation. Tier 2.",
    why: "Full visibility into exactly what the AI is doing on your behalf.",
    how: [
      "Review the recent agent activity.",
      "Open Settings → AI Agents to enable or preview each one.",
      "Approve pending proposals in Approvals.",
    ],
  },
  "/approvals": {
    title: "Approvals",
    what: "The inbox where every AI-proposed action waits for your decision before it can touch the outside world.",
    who: "The owner or approver. Tier 2.",
    why: "AI earns autonomy, it never assumes it — nothing is sent, flipped or closed without an authorized approval behind it.",
    how: [
      "Open each proposal — agent, action, reason, confidence.",
      "Approve, Edit & approve, or Reject.",
      "Approving also executes the action immediately.",
    ],
  },
  "/simulator": {
    title: "Idea Simulator",
    what: "Turns a business idea into a structured 'digital twin' — personas, scores, a roadmap and the risks.",
    who: "Founders pressure-testing an idea. Tier 2.",
    why: "See an idea's shape and its risks before you bet real time and money on it.",
    how: [
      "Describe your idea.",
      "Click 'Build Digital Twin'.",
      "Or click 'See a finished example' for a zero-API preview.",
    ],
  },
  "/settings": {
    title: "Settings",
    what: "Connect your channels, configure notifications, and manage your workspace.",
    who: "The owner or admin.",
    why: "One place to wire up integrations and control how BizMemory works for you.",
    how: [
      "Connect Gmail / Slack / WhatsApp under Integrations.",
      "Set up briefing and alert delivery under Notifications.",
      "Manage your plan, governance, audit trail and more.",
    ],
  },
  "/settings/agents": {
    title: "AI Agents",
    what: "Turn each of the five agents on or off, preview them with 'Run now', and set their thresholds.",
    who: "The owner enabling automation. Tier 2.",
    why: "Agents are off by default — they earn trust as you choose to opt in, one at a time.",
    how: [
      "Click 'Run now' to preview what an agent would do (even while it's off).",
      "Enable only the agents you trust.",
      "For Collections, set 'follow up after N days overdue'.",
    ],
  },
  "/settings/governance": {
    title: "Governance",
    what: "Decide what auto-approves versus what waits for you — with a hard floor: auto-approval always requires confidence ≥ 90.",
    who: "The owner setting the safety rails. Tier 2.",
    why: "It controls exactly how much autonomy the AI has, with maximum caution as the default.",
    how: [
      "Set auto-approve per action type.",
      "Reserve 'Always auto-approve' for reversible, low-risk actions only.",
      "Keep sending emails on manual approval.",
    ],
  },
  "/settings/audit-log": {
    title: "Audit Trail",
    what: "A tamper-evident record of every change — by a human or an AI agent — with who, what, when, why, and the before/after state.",
    who: "The owner, a board, or an auditor. Tier 2.",
    why: "It turns 'trust us with your data' into a defensible, fully auditable claim.",
    how: [
      "Filter by actor, action or date.",
      "Open any entry to see its before/after state.",
      "Export it for a board or an auditor.",
    ],
  },
  "/settings/compliance": {
    title: "Compliance",
    what: "Your data-handling, export and deletion controls in one place.",
    who: "The owner answering 'is my data safe?'. Tier 2.",
    why: "It lowers buying risk — clean export and full deletion are available anytime.",
    how: [
      "Review what's stored.",
      "Export your data whenever you need it.",
      "Delete data or the whole workspace if you choose.",
    ],
  },
  "/settings/industry": {
    title: "Industry Module",
    what: "Switch on a deep module — Manufacturing, Logistics or Construction — that adds vertical widgets and capture.",
    who: "Businesses in those verticals. Tier 2.",
    why: "The generic engine gains industry-specific context where it matters. It's additive — with no module selected, nothing changes.",
    how: [
      "Pick your industry (or none).",
      "New widgets and extraction appear automatically.",
      "Capture vertical updates — material orders, delivery trips, site updates.",
    ],
  },
  "/settings/billing": {
    title: "Billing & Plan",
    what: "Your plan, trial status and upgrade options.",
    who: "The owner or admin.",
    why: "Manage which features are unlocked and control your subscription.",
    how: [
      "Review your current plan and trial.",
      "Compare the plans.",
      "Upgrade when you're ready.",
    ],
  },
  "/admin/ai-quality": {
    title: "AI Quality",
    what: "An honest accuracy dashboard built from the AIOutput log — review accuracy broken down by source channel and by confidence factor, with corrected items diffed against the originals.",
    who: "The owner or admin tuning trust. Tier 2.",
    why: "It tells you exactly which extractions to trust and which prompt to tighten — and it counts only items a human actually reviewed, so it can't inflate itself.",
    how: [
      "Read the headline review accuracy.",
      "Break it down by channel and by factor.",
      "Act on the weakest factor (e.g. 'WhatsApp deadlines get corrected most').",
    ],
  },
};

/** A friendly default so the help button works even on an uncatalogued page. */
const GENERIC: PageHelp = {
  title: "About this page",
  what: "This is part of your Business Memory OS. Every page reads the same underlying data, so insight compounds here instead of fragmenting across disconnected tools.",
  who: "Founder-led teams running on WhatsApp, email, calls and meetings.",
  why: "BizMemory captures every promise, predicts what's about to break weeks early, and proposes governed actions that you approve.",
  how: [
    "Use the sidebar to move between modules.",
    "Capture data at Ingest to bring this page to life.",
    "Ask anything in plain English from Ask AI.",
    "Click the ? on any page for that page's specific guide.",
  ],
};

/**
 * Resolve the best help entry for a pathname: exact match first, then the
 * closest registered parent route (so /clients/abc123 → /clients and
 * /analytics/reports/builder → /analytics/reports → /analytics), then GENERIC.
 */
export function helpFor(pathname: string): PageHelp {
  if (HELP[pathname]) return HELP[pathname];
  const segs = pathname.split("/").filter(Boolean);
  for (let i = segs.length - 1; i >= 1; i--) {
    const parent = "/" + segs.slice(0, i).join("/");
    if (HELP[parent]) return HELP[parent];
  }
  return GENERIC;
}

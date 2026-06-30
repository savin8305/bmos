GROUP({
  title: "Module Reference · Foresight",
  icon: "trending",
  pages: [
    /* ---------------------------------------------------------------- */
    {
      id: "predictions",
      navTitle: "Predictions Engine",
      icon: "trending",
      eyebrow: "Module Reference",
      title: "Predictions Engine",
      subtitle:
        "A deterministic crystal ball that reads your own business data and tells you what's about to go wrong — before it does. No black-box ML: every number ships with the signals that produced it.",
      blocks: [
        {
          t: "diagram",
          name: "predictions",
          caption: "Commitments + clients + invoices → health, churn, deadline risk, forecast, early warnings",
        },
        {
          t: "section",
          heading: "Business Health — one number, five honest components",
          html:
            "<p>The headline gauge is a 0–100 composite (Resilient 70+, Watch 40–69, Fragile below) blending five ratios, each shown as its own bar so you see which lever is dragging the score down:</p>" +
            "<ul>" +
            "<li>Commitment completion (30%) · on-time delivery (20%) · invoice collection (20%) · client health (15%) · workload balance (15%)</li>" +
            "<li><code>score = round(100 × (0.30·completion + 0.20·onTime + 0.20·collection + 0.15·clientHealth + 0.15·balance))</code></li>" +
            "</ul>",
        },
        {
          t: "section",
          heading: "Churn risk & deadline-miss risk, with receipts",
          html:
            "<p>For each client, churn probability starts at half the stored risk score, then adds <strong>+8</strong> per overdue commitment, <strong>+6</strong> per invoice paid/owed late, and <strong>+15</strong> if no activity in 21+ days — every signal recorded in plain English. Plotted on a churn-vs-revenue matrix so you save the top-right first. Deadline-miss risk pins already-overdue items at 95%, then accumulates from owner overload (+30 if >6 open), missing deadlines (+15), staleness (+12), the owner's <em>learned</em> historical late rate, and imminence (+20 if due within 2 days) — surfacing the top 12.</p>",
        },
        {
          t: "section",
          heading: "Revenue forecast & the accuracy feedback loop",
          html:
            "<p>The forecast shows six months of actually-collected cash, then projects three months weighted <strong>85% to concrete receivables and 15% to historical run-rate</strong>, plus 30/60/90-day cash windows. Clicking <strong>Save snapshot</strong> persists predictions and auto-grades any whose outcome is now knowable (a deadline miss vs reality, a client turning 'churned'), feeding a per-type <strong>PredictionAccuracy</strong> tally — the data moat that makes the model demonstrably sharper for your specific business over time.</p>",
        },
        {
          t: "callout",
          variant: "tip",
          title: "Early warnings, 2–6 weeks ahead",
          html: "Four pattern scanners: <strong>revenue cliff</strong> (new commitments dropped below 60% of the prior 3-week window), <strong>pipeline drying</strong> (nothing new in 14+ days), <strong>team burnout</strong> (an owner with 8+ open items), and <strong>client drift</strong> (top churn client ≥60%). Each carries a confidence and an expandable reason.",
        },
        {
          t: "stats",
          items: [
            { value: "30/20/20/15/15", label: "Health weighting", note: "completion·on-time·collection·client·balance" },
            { value: "85/15", label: "Forecast blend", note: "receivables vs historical run-rate" },
            { value: "Top 12", label: "Deadline risks", note: "ranked by miss likelihood" },
            { value: "8 open", label: "Burnout threshold", note: "triggers an overload warning" },
          ],
        },
        {
          t: "cards",
          cols: 2,
          items: [
            { icon: "eye", accent: "teal", title: "Where it's most effective", detail: "A founder wanting a daily glance at whether the business is healthy or drifting; service SMEs where losing one client materially hurts; operators who distrust 'AI magic' and need every prediction explainable." },
            { icon: "wallet", accent: "emerald", title: "Business value", detail: "Catches problems 2–6 weeks early, quantifies exactly which clients are at risk and how much money is exposed, and builds a provable accuracy track record — zero added data entry." },
          ],
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: "continuity",
      navTitle: "Continuity Brain",
      icon: "key",
      eyebrow: "Module Reference",
      title: "Business Continuity Brain",
      subtitle:
        "It quietly answers the question every owner dreads: 'What breaks if this person doesn't show up tomorrow?' — measured from your existing commitment data, with no surveys.",
      blocks: [
        {
          t: "diagram",
          name: "continuity",
          caption: "Pull a key person out and watch the ripple — sole clients, at-risk commitments, revenue exposed",
        },
        {
          t: "section",
          heading: "The irreplaceability score",
          html:
            "<p>For each person, <code>computeCard</code> in <code>lib/continuity.ts</code> builds a raw score from four weighted signals, clamped 0–100. The dominant driver is being the <strong>sole handler of a client</strong> (22 points each) — the purest single-point-of-failure. The full formula:</p>" +
            "<ul><li><code>raw = sole_clients×22 + distinct_clients×6 + open_commitments×3 + dependents×4 + (active ? 8 : 0)</code></li>" +
            "<li>Tiered: ≥80 critical · ≥60 high · ≥40 medium · else low</li></ul>",
        },
        {
          t: "section",
          heading: "Org Business Continuity Score & what-if simulation",
          html:
            "<p>The hero number is <code>100 − (0.5×worst person + 0.5×team average)</code> — higher means more resilient — labelled Resilient (70+), Some exposure (40–69), or Fragile. The equal weighting deliberately punishes one extreme bottleneck. The <strong>what-if simulator</strong> answers 'what breaks if X is away for 30/60/90 days?': it finds the clients only that person handles, totals the unpaid invoice revenue tied to them (revenue at risk, in rupees), lists commitments at risk with coverage notes, and derives an impact verdict plus recommended actions.</p>",
        },
        {
          t: "section",
          heading: "Process DNA & one-click knowledge transfer",
          html:
            "<p><code>lib/process-dna.ts</code> clusters commitments by a normalized 'action signature' (it strips client/project names and stopwords so 'send proposal to Acme' and 'send proposal to Beta' collapse together). Any signature seen twice becomes a detected process, reporting primary owner, instance count, average duration, on-time rate and recency — flagged <strong>at risk</strong> when only one person runs it or its on-time rate drops below 60%. The <strong>Transfer</strong> button converts a risky person's profile into real, tracked high-priority handover commitments, so the handover becomes a deliverable rather than a good intention.</p>",
        },
        {
          t: "stats",
          items: [
            { value: "22 pts", label: "Sole-client weight", note: "the dominant risk driver" },
            { value: "50/50", label: "Continuity blend", note: "worst person + team average" },
            { value: "30/60/90", label: "Simulation horizons", note: "the three accepted windows" },
            { value: "<60%", label: "Process at-risk cutoff", note: "on-time rate below this is flagged" },
          ],
        },
        {
          t: "cards",
          cols: 2,
          items: [
            { icon: "users", accent: "teal", title: "Where it's most effective", detail: "Planning for a key employee's resignation or leave; spotting hidden single-points-of-failure; quantifying revenue exposure before approving leave; board/investor 'bus factor' conversations." },
            { icon: "shield", accent: "emerald", title: "Business value", detail: "Prevents the silent loss of client relationships and tribal knowledge when a key person leaves — naming it early and forcing a documented handover, all derived live with nothing to maintain." },
          ],
        },
        {
          t: "callout",
          variant: "tip",
          html: "The org score is deliberately dragged down by your single most irreplaceable person (50% weight), so fixing one bottleneck moves the needle more than broad tweaks. A client only counts as 'sole' when literally no one else has any commitment tied to it — adding even one shared commitment for a backup flips it.",
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: "meetings",
      navTitle: "Meeting Intelligence",
      icon: "calendar",
      eyebrow: "Module Reference",
      title: "Meeting Intelligence",
      subtitle:
        "Drop a meeting transcript in one end; tracked commitments, AI summaries, decisions and a live deal timeline come out the other.",
      blocks: [
        {
          t: "diagram",
          name: "meeting",
          caption: "Transcript → clean → chunk → extract → dedupe → tracked commitments + summary + decisions",
        },
        {
          t: "section",
          heading: "The transcript-to-commitment pipeline",
          html:
            "<p>The core is a deterministic pipeline: <strong>clean → chunk → extract → dedupe → save → mark processed</strong>. It detects the transcript format (VTT, SRT, Zoom JSON, Google Meet TXT, or plain) and normalizes it to a uniform '[Speaker]: text' form. Long transcripts split into 12,000-char chunks with 600-char overlap so nothing on a boundary is lost. Each chunk is sent with a meeting-aware prompt that hunts for commitment language in both <strong>English and Hinglish</strong> ('I'll send', 'main karunga'), then results dedupe across chunks. Commitments save through the same confidence/trust pipeline and link back to the meeting.</p>",
        },
        {
          t: "section",
          heading: "AI summary, decisions & topics",
          html:
            "<p>Separately, <code>generateMeetingSummary</code> populates the meeting's summary, key decisions and key topics — triggered by a button on the detail page. With an LLM key it sends up to 24,000 chars and asks for strict JSON (a 2–4 sentence summary, up to 6 decisions, up to 8 topics); without one it falls back to a deterministic summary built from the extracted commitments ('This meeting produced 5 tracked commitments across 3 owners'), so the path never throws.</p>",
        },
        {
          t: "section",
          heading: "Sales call analysis & deal timelines",
          html:
            "<p>A sales call is treated as a source of commitments too, but extracts far more in one pass: the rep's promises and the client's promises, a summary, an outcome, a sentiment label and a −100…+100 score, objections with how they were handled, plus decision-makers, competitors and buying signals. Only the rep's promises become tracked Commitments. Each call updates a per-client <strong>Deal Timeline</strong> (with a deterministic 0–100 risk score: lost = 100, +15 per overdue commitment, at-risk at ≥60) and the rep's coaching profile.</p>",
        },
        {
          t: "callout",
          variant: "info",
          title: "Platform integrations: wired vs deferred",
          html: "<strong>Wired for meetings:</strong> Zoom (OAuth sync + signed webhook), Google Meet (Drive-based), Google Calendar (CalendarEvent upsert). <strong>Deferred:</strong> Microsoft Teams (a label on the manual-paste path only, no sync) and audio/Whisper transcription. The zero-setup path — pasting a transcript — always works.",
        },
        {
          t: "stats",
          items: [
            { value: "12,000", label: "Chunk size (chars)", note: "600-char overlap" },
            { value: "24,000", label: "Summary window", note: "max cleaned transcript sent" },
            { value: "≥60", label: "Deal at-risk threshold", note: "+15 per overdue commitment" },
            { value: "−100…+100", label: "Sentiment scale", note: "per-call score + emoji label" },
          ],
        },
        {
          t: "cards",
          cols: 2,
          items: [
            { icon: "calendar", accent: "teal", title: "Where it's most effective", detail: "Teams that hold many meetings and forget who promised what; managers needing a 30-second catch-up; SME sales teams without a heavyweight CRM; bilingual Hinglish-speaking teams." },
            { icon: "git", accent: "emerald", title: "Business value", detail: "Stops dropped action items, replaces manual minutes in one click, surfaces deal risk early, and builds institutional memory so context survives when a key salesperson leaves." },
          ],
        },
      ],
    },

    /* ---------------------------------------------------------------- */
    {
      id: "simulator",
      navTitle: "Idea Simulator",
      icon: "sparkles",
      eyebrow: "Module Reference",
      title: "Idea & Decision Simulator",
      subtitle:
        "Walk inside any idea before you build it — paste a plan, get back a living 'digital twin' with characters, money, risks, six scenarios, and a scorecard. Stateless and safe.",
      blocks: [
        {
          t: "prose",
          html:
            "<p>The Idea Simulator turns a raw idea, PRD, or pitch into a structured 'digital twin' — a single AI-generated document you walk through section by section. Instead of summarizing, it asks the model to think simultaneously like a founder, investor, CTO, PM, designer, customer, and growth lead, then returns one large JSON object: actors, personas, end-to-end workflows, architecture diagrams, the business engine, a probability-vs-impact risk matrix, six standard scenarios, a roadmap, and eight scores rolled into one Twin Score. It's deliberately <strong>stateless</strong> — it never touches the commitments database — so you can stress-test a decision safely.</p>",
        },
        {
          t: "section",
          heading: "Forced JSON output that never crashes the UI",
          html:
            "<p><code>runSimulation()</code> describes the exact JSON shape in the prompt and uses JSON-object output (<code>response_format: { type: 'json_object' }</code>) rather than brittle tool-calling, with a fallback that extracts JSON from raw text. Because models drift, the raw output runs through <code>normalizeTwin()</code> before it reaches the page: every array is coerced to an array, string fields are de-arrayed, scores are clamped to 0–10, and missing pieces get safe defaults — so the results view never breaks.</p>",
        },
        {
          t: "section",
          heading: "The Twin Score & the disciplined stress-test",
          html:
            "<p>Eight dimensions are scored 0–10: Problem Strength, Market Need, Scalability, Revenue Potential, Moat, Complexity, Execution Difficulty, Investment Readiness. <strong>Complexity and Execution Difficulty are inverted</strong> (high is bad), and the headline Twin Score is the average 'goodness'. The prompt forces exactly <strong>six scenarios</strong> — Best, Average, Worst, Viral Growth, 1M Users, Market Competition — so every idea gets the same disciplined downside, not just the pitch. A nine-variable Customization panel turns assumptions into hard constraints you can re-run against.</p>",
        },
        {
          t: "callout",
          variant: "tip",
          html: "No provider key yet? Click <strong>'See a finished example'</strong> to load a complete twin of the product itself with zero API calls. Always read the amber <strong>'Assumptions made'</strong> panel — it tells you exactly which numbers the AI invented, so you know what to verify before spending money.",
        },
        {
          t: "stats",
          items: [
            { value: "14", label: "Twin sections", note: "idea → personas → architecture → score" },
            { value: "6", label: "Mandatory scenarios", note: "including Worst Case & Competition" },
            { value: "9", label: "What-if variables", note: "blank = infer, filled = constraint" },
            { value: "~30–60s", label: "Typical build time", note: "single stateless API call" },
          ],
        },
        {
          t: "cards",
          cols: 2,
          items: [
            { icon: "target", accent: "teal", title: "Where it's most effective", detail: "Pre-mortem on a new product or market before committing budget; pitch/fundraising prep; go/no-go decisions where the downside must be as explicit as the upside; comparing options under different models." },
            { icon: "clock", accent: "emerald", title: "Business value", detail: "Compresses days of analyst/strategist work into ~30–60 seconds, forces the downside into view, and lists its own assumptions so leaders know exactly what to verify before acting." },
          ],
        },
      ],
    },
  ],
});

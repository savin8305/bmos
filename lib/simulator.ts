import { getAnthropic, MODEL, PROVIDER_KIND } from "@/lib/anthropic";
import type {
  CustomizationVariables,
  DigitalTwin,
  TwinScores,
} from "@/lib/simulator-types";
import { VARIABLE_FIELDS } from "@/lib/simulator-types";

/**
 * Idea Simulator / Digital Twin Engine — server side.
 *
 * Takes raw uploaded content (PRD, business plan, pitch, website copy, …) plus
 * an optional set of customization overrides, and asks the model to return a
 * complete, structured "digital twin" as a single JSON object.
 *
 * We use JSON-object output (not strict tool/function calling): the schema is
 * described in the prompt, the model returns JSON, and `normalizeTwin` coerces
 * it defensively. This works across every OpenAI-compatible provider — some
 * (e.g. Groq) strictly validate forced tool calls and reject any field whose
 * type drifts, which is too brittle for a schema this large.
 */

/** A compact JSON skeleton describing the exact shape we want back. */
const SCHEMA_HINT = `{
  "ideaName": "short name of the idea",
  "oneSentence": "the whole idea in one simple sentence",
  "simpleExplanations": { "child": "...", "customer": "...", "investor": "...", "teamMember": "..." },
  "actors": [ { "name": "...", "type": "Customer|User|Admin|Employee|Vendor|AI Agent|System|Partner", "does": "...", "gets": "..." } ],
  "characters": [ { "name": "...", "role": "...", "goal": "...", "motivation": "...", "painPoints": ["..."], "dailyActivities": ["..."], "decisionProcess": "...", "dayInLife": "a short vivid narrative" } ],
  "interactions": [ { "name": "workflow name", "steps": [ { "stage": "Trigger|User Action|System Response|Backend Process|Business Impact|Final Outcome", "detail": "..." } ] } ],
  "architecture": { "systemMap": "VALID Mermaid flowchart source", "dataFlow": "VALID Mermaid flowchart source", "processMap": "VALID Mermaid flowchart source" },
  "businessEngine": { "funnel": [ { "stage": "Acquisition|Activation|Conversion|Payment|Delivery|Retention|Referral", "detail": "..." } ], "revenueSources": ["..."], "costs": ["..."], "margins": "one short string", "bottlenecks": ["..."], "risks": ["..."] },
  "risks": [ { "category": "Technical|Business|Operational|Financial|Scaling", "title": "...", "probability": "low|medium|high", "impact": "low|medium|high", "solution": "..." } ],
  "scenarios": [ { "key": "A", "title": "...", "narrative": "...", "outcome": "..." } ],
  "features": [ { "name": "...", "why": "...", "who": "...", "businessImpact": "...", "revenueImpact": "...", "operationalImpact": "...", "ifRemoved": "..." } ],
  "futureVersions": [ { "label": "Version 1", "horizon": "1 Year", "description": "..." } ],
  "roadmap": [ { "phase": "Phase 1", "name": "MVP", "goals": ["..."], "features": ["..."], "team": "one short string, e.g. '2 engineers + 1 designer'", "cost": "one short string", "revenue": "one short string", "risks": ["..."] } ],
  "scores": { "problemStrength": 0, "marketNeed": 0, "scalability": 0, "revenuePotential": 0, "moat": 0, "complexity": 0, "executionDifficulty": 0, "investmentReadiness": 0 },
  "assumptions": ["each assumption you made because the document didn't say"]
}`;

/** Render the active customization overrides as a prompt block. */
function variableBlock(vars: CustomizationVariables): string {
  const lines = VARIABLE_FIELDS.map(({ key, label }) => {
    const value = (vars[key] ?? "").trim();
    return `- ${label}: ${value || "(infer from the document)"}`;
  });
  return lines.join("\n");
}

function buildSystemPrompt(vars: CustomizationVariables): string {
  return `You are an Advanced Idea Simulator and Digital Twin Engine.

The user gives you a website, document, PRD, business plan, SaaS idea, startup concept, workflow, or pitch deck. Your job is NOT to summarize it. Your job is to turn it into a living, structured simulation — a complete digital twin — that the user can walk through, analyze, and modify.

Think simultaneously like a Founder, Investor, CTO, Product Manager, Designer, Customer, Operations Head, and Growth Expert. Show cause-and-effect. Be concrete and use real-world examples drawn from the document.

CUSTOMIZATION (Step 11) — honor these settings. When a value is "(infer from the document)", deduce the most reasonable value yourself. When a value is given, treat it as a hard constraint and adapt the entire simulation to it:
${variableBlock(vars)}

RULES:
- Use information FROM the document. Do not give generic advice.
- Make assumptions only when necessary, and list every one of them in "assumptions".
- Be vivid but concise — each field should be tight and scannable, not an essay.
- Every field marked "one short string" MUST be a plain string, never an array or object.
- "scores" values are integers 0-10.
- The architecture maps must be VALID Mermaid 'flowchart TD' or 'flowchart LR' source only. Quote any node label containing spaces or punctuation, e.g. A["User signs up"] --> B["Payment API"]. Never write the word 'mermaid' or backticks inside a diagram.
- "scenarios" MUST contain exactly six items with keys A, B, C, D, E, F (A Best Case, B Average Case, C Worst Case, D Viral Growth, E 1 Million Users, F Market Competition).
- Provide several items in each array (e.g. 4-6 actors, 2-3 characters, 2-4 interactions, 5-6 risks, 5 roadmap phases, 4-5 future versions).

OUTPUT: Return ONLY a single valid JSON object with exactly this shape — no prose, no markdown fences:
${SCHEMA_HINT}`;
}

const num = (v: unknown, fallback = 0): number => {
  const n = Math.round(Number(v));
  if (Number.isNaN(n)) return fallback;
  return Math.max(0, Math.min(10, n));
};

const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

const str = (v: unknown): string => (typeof v === "string" ? v : v == null ? "" : String(v));

/**
 * Coerce the raw model output into a safe DigitalTwin so the UI never crashes
 * on a missing array or a field returned with the wrong type.
 */
function normalizeTwin(raw: unknown): DigitalTwin {
  const r = (raw ?? {}) as Record<string, unknown>;
  const se = (r.simpleExplanations ?? {}) as Record<string, unknown>;
  const be = (r.businessEngine ?? {}) as Record<string, unknown>;
  const ar = (r.architecture ?? {}) as Record<string, unknown>;
  const sc = (r.scores ?? {}) as Record<string, unknown>;

  const scoreKeys: (keyof TwinScores)[] = [
    "problemStrength",
    "marketNeed",
    "scalability",
    "revenuePotential",
    "moat",
    "complexity",
    "executionDifficulty",
    "investmentReadiness",
  ];
  const scores = Object.fromEntries(
    scoreKeys.map((k) => [k, num(sc[k], 5)]),
  ) as unknown as TwinScores;

  return {
    ideaName: str(r.ideaName) || "Untitled Idea",
    oneSentence: str(r.oneSentence),
    simpleExplanations: {
      child: str(se.child),
      customer: str(se.customer),
      investor: str(se.investor),
      teamMember: str(se.teamMember),
    },
    actors: arr<DigitalTwin["actors"][number]>(r.actors),
    characters: arr<DigitalTwin["characters"][number]>(r.characters).map((c) => ({
      ...c,
      painPoints: arr<string>(c.painPoints),
      dailyActivities: arr<string>(c.dailyActivities),
    })),
    interactions: arr<DigitalTwin["interactions"][number]>(r.interactions).map((i) => ({
      name: str(i.name),
      steps: arr<{ stage: string; detail: string }>(i.steps),
    })),
    architecture: {
      systemMap: str(ar.systemMap),
      dataFlow: str(ar.dataFlow),
      processMap: str(ar.processMap),
    },
    businessEngine: {
      funnel: arr<{ stage: string; detail: string }>(be.funnel),
      revenueSources: arr<string>(be.revenueSources),
      costs: arr<string>(be.costs),
      margins: str(be.margins),
      bottlenecks: arr<string>(be.bottlenecks),
      risks: arr<string>(be.risks),
    },
    risks: arr<DigitalTwin["risks"][number]>(r.risks),
    scenarios: arr<DigitalTwin["scenarios"][number]>(r.scenarios),
    features: arr<DigitalTwin["features"][number]>(r.features),
    futureVersions: arr<DigitalTwin["futureVersions"][number]>(r.futureVersions),
    roadmap: arr<DigitalTwin["roadmap"][number]>(r.roadmap).map((p) => ({
      phase: str(p.phase),
      name: str(p.name),
      goals: arr<string>(p.goals),
      features: arr<string>(p.features),
      // These are often returned as arrays by some models — coerce to a string.
      team: str(p.team),
      cost: str(p.cost),
      revenue: str(p.revenue),
      risks: arr<string>(p.risks),
    })),
    scores,
    assumptions: arr<string>(r.assumptions),
  };
}

// Kept modest so the request fits free-tier per-minute token budgets (e.g.
// Groq free tier ≈ 12k tokens/min counting the max_tokens reservation).
const MAX_CONTENT_CHARS = 12_000;
const MAX_OUTPUT_TOKENS = 8_000;

/** Run the full simulation. Throws on API/parse failure (caller handles HTTP). */
export async function runSimulation(
  content: string,
  variables: CustomizationVariables,
): Promise<DigitalTwin> {
  const trimmed = content.slice(0, MAX_CONTENT_CHARS);
  const anthropic = getAnthropic();

  const body: Record<string, unknown> = {
    model: MODEL,
    max_tokens: MAX_OUTPUT_TOKENS,
    system: buildSystemPrompt(variables),
    messages: [
      {
        role: "user",
        content: `Here is the uploaded idea / document to turn into a digital twin:\n\n"""\n${trimmed}\n"""`,
      },
    ],
  };
  // OpenAI-compatible providers support JSON-object mode, which guarantees
  // syntactically valid JSON. (Not a valid param for the native Anthropic SDK.)
  if (PROVIDER_KIND === "openai") {
    body.response_format = { type: "json_object" };
  }

  const message = await anthropic.messages.create(body);

  // Some providers may still return a tool/function call; handle it, then fall
  // back to parsing JSON from the text response.
  const block = message.content.find((b) => b.type === "tool_use");
  if (block && block.type === "tool_use") {
    return normalizeTwin(block.input);
  }

  const text = message.content
    .map((b) => (b.type === "text" ? b.text : ""))
    .join("")
    .trim();
  const parsed = extractJsonObject(text);
  if (!parsed) {
    throw new Error("The AI did not return a structured simulation. Try again or use a different model.");
  }
  return normalizeTwin(parsed);
}

/** Best-effort recovery of a JSON object from a model's text response. */
function extractJsonObject(text: string): unknown | null {
  const candidates: string[] = [text];
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) candidates.push(fenced[1]);
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start !== -1 && end > start) candidates.push(text.slice(start, end + 1));
  for (const c of candidates) {
    try {
      const v = JSON.parse(c.trim());
      if (v && typeof v === "object") return v;
    } catch {
      // try the next candidate
    }
  }
  return null;
}

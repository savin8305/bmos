import { getAnthropic, MODEL, hasApiKey } from "../anthropic";
import { normalizeExtracted } from "../extract";
import type { ExtractedCommitment } from "../types";

/**
 * Phase 10 — sales-call extraction. ONE LLM pass over a transcript returns the
 * rep's commitments, the client's commitments, and rich call metadata
 * (sentiment, outcome, objections, topics). Graceful: returns null without a
 * provider key (the pipeline then falls back to a deterministic summary).
 */

export interface CallObjection {
  objection: string;
  response: string;
  resolved: boolean;
}

export interface CallMetadata {
  outcome: string; // interested | follow_up | not_interested | won | lost
  sentiment: string; // enthusiastic | positive | neutral | cautious | negative
  sentimentScore: number; // -100..100
  summary: string;
  keyTopics: string[];
  objections: CallObjection[];
  nextFollowUpDate: string | null;
  decisionMakers: string[];
  competitorsMentioned: string[];
  buyingSignals: string[];
  riskSignals: string[];
}

export interface ClientCommitment {
  owner: string;
  task: string;
  deadlineRaw: string | null;
  sourceQuote: string | null;
}

export interface SalesExtraction {
  commitments: ExtractedCommitment[]; // the sales rep's promises
  clientCommitments: ClientCommitment[]; // what the client said they'd do
  metadata: CallMetadata;
}

function parseJsonObject(text: string): Record<string, unknown> | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidates = [text.trim(), fenced?.[1]?.trim()].filter(Boolean) as string[];
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start !== -1 && end > start) candidates.push(text.slice(start, end + 1));
  for (const c of candidates) {
    try {
      return JSON.parse(c) as Record<string, unknown>;
    } catch {
      /* try next */
    }
  }
  return null;
}

function strArray(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}

const SYSTEM = `You are a sales intelligence AI analyzing a sales call transcript (English or Hinglish).

Extract and return ONLY valid JSON (no prose, no markdown fences) with EXACTLY these keys:
{
  "commitments": [{ "owner": "<sales rep name>", "task": "<what the rep promised>", "client": "<client/company or null>", "deadlineRaw": "<raw deadline phrase or null>", "priority": "high|medium|low", "confidence": "high|medium|low", "sourceQuote": "<exact sentence>" }],
  "clientCommitments": [{ "owner": "<client name/company>", "task": "<what the client said they'd do>", "deadlineRaw": "<phrase or null>", "sourceQuote": "<exact sentence>" }],
  "metadata": {
    "outcome": "interested|follow_up|not_interested|won|lost",
    "sentiment": "enthusiastic|positive|neutral|cautious|negative",
    "sentimentScore": <integer -100..100>,
    "summary": "<2-3 sentence summary>",
    "keyTopics": ["..."],
    "objections": [{ "objection": "<text>", "response": "<how the rep handled it>", "resolved": true|false }],
    "nextFollowUpDate": "<phrase for next contact or null>",
    "decisionMakers": ["..."],
    "competitorsMentioned": ["..."],
    "buyingSignals": ["..."],
    "riskSignals": ["..."]
  }
}
"commitments" = promises the SALES REP made. "clientCommitments" = things the CLIENT said they'd do. Be specific and concise. Return ONLY the JSON object.`;

export async function extractSalesCall(opts: {
  transcript: string;
  repName?: string | null;
  clientName?: string | null;
}): Promise<SalesExtraction | null> {
  if (!hasApiKey() || !opts.transcript.trim()) return null;

  const context = `Sales rep: ${opts.repName || "unknown"}. Client: ${opts.clientName || "unknown"}.\n\nTranscript:\n${opts.transcript.slice(0, 24_000)}`;

  try {
    const llm = getAnthropic();
    const message = await llm.messages.create({
      model: MODEL,
      max_tokens: 2048,
      system: SYSTEM,
      messages: [{ role: "user", content: context }],
    });
    const text = message.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    const obj = parseJsonObject(text);
    if (!obj) return null;

    const commitments = (Array.isArray(obj.commitments) ? obj.commitments : [])
      .map(normalizeExtracted)
      .filter((c): c is ExtractedCommitment => c !== null);

    const clientCommitments: ClientCommitment[] = (Array.isArray(obj.clientCommitments) ? obj.clientCommitments : [])
      .map((r) => {
        const o = r as Record<string, unknown>;
        const task = typeof o.task === "string" ? o.task.trim() : "";
        if (!task) return null;
        return {
          owner: typeof o.owner === "string" ? o.owner : opts.clientName || "Client",
          task,
          deadlineRaw: typeof o.deadlineRaw === "string" ? o.deadlineRaw : null,
          sourceQuote: typeof o.sourceQuote === "string" ? o.sourceQuote : null,
        };
      })
      .filter((c): c is ClientCommitment => c !== null);

    const m = (obj.metadata ?? {}) as Record<string, unknown>;
    const score = Number(m.sentimentScore);
    const metadata: CallMetadata = {
      outcome: typeof m.outcome === "string" ? m.outcome : "follow_up",
      sentiment: typeof m.sentiment === "string" ? m.sentiment : "neutral",
      sentimentScore: Number.isFinite(score) ? Math.max(-100, Math.min(100, Math.round(score))) : 0,
      summary: typeof m.summary === "string" ? m.summary : "",
      keyTopics: strArray(m.keyTopics),
      objections: Array.isArray(m.objections)
        ? (m.objections as Record<string, unknown>[]).map((o) => ({
            objection: String(o.objection ?? ""),
            response: String(o.response ?? ""),
            resolved: !!o.resolved,
          }))
        : [],
      nextFollowUpDate: typeof m.nextFollowUpDate === "string" ? m.nextFollowUpDate : null,
      decisionMakers: strArray(m.decisionMakers),
      competitorsMentioned: strArray(m.competitorsMentioned),
      buyingSignals: strArray(m.buyingSignals),
      riskSignals: strArray(m.riskSignals),
    };

    return { commitments, clientCommitments, metadata };
  } catch (err) {
    console.error("[calls/extractor] failed:", err);
    return null;
  }
}

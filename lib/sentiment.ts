import { prisma } from "./prisma";
import { getAnthropic, MODEL, hasApiKey } from "./anthropic";

/**
 * Phase 16 — Sentiment & Risk-Tone Intelligence (single-tenant, computed live).
 *
 * Phase 10 reads relationship *behavior* (cadence/warmth); this reads the
 * *emotional layer in the words*. A deterministic tone lexicon scores recent
 * communications (emails, Slack, meeting summaries, commitment source quotes),
 * rolls them up per client into a mood + trend, and surfaces escalation alerts.
 * An optional, bounded LLM pass summarizes what the most-concerning clients are
 * worried about. No new tables; degrades gracefully without an LLM key (and
 * per-source, so a missing table never blanks the view).
 */

export type Mood = "positive" | "neutral" | "concerned" | "frustrated";
export type ToneTrend = "improving" | "stable" | "worsening";
export type CommSource = "email" | "slack" | "meeting" | "commitment";

// --- lexicon ----------------------------------------------------------------
const NEGATIVE = [
  "disappointed", "frustrated", "frustrating", "unacceptable", "unhappy", "concerned",
  "concern", "issue", "problem", "delay", "delayed", "late", "wrong", "mistake", "error",
  "complaint", "escalate", "escalation", "not working", "broken", "refund", "cancel",
  "terminate", "poor", "worst", "angry", "upset", "ridiculous", "unprofessional",
  "still waiting", "waiting for", "chasing", "third time", "yet again", "no response",
  "let down", "not happy", "fed up", "disappointing", "unresolved",
];
const POSITIVE = [
  "thanks", "thank you", "great", "excellent", "appreciate", "appreciated", "happy",
  "pleased", "perfect", "wonderful", "well done", "awesome", "fantastic", "love it",
  "great job", "much appreciated", "looking forward",
];
const URGENCY = ["urgent", "asap", "immediately", "critical", "emergency", "right away", "eod", "by today"];

function countHits(haystack: string, terms: string[]): { count: number; matched: string[] } {
  let count = 0;
  const matched: string[] = [];
  for (const t of terms) {
    const n = haystack.split(t).length - 1;
    if (n > 0) {
      count += n;
      matched.push(t);
    }
  }
  return { count, matched };
}

export interface ToneAnalysis {
  score: number; // -100 (frustrated) .. +100 (delighted)
  mood: Mood;
  signals: string[];
  urgent: boolean;
}

export function analyzeTone(text: string): ToneAnalysis {
  const t = (text || "").toLowerCase();
  if (!t.trim()) return { score: 0, mood: "neutral", signals: [], urgent: false };
  const neg = countHits(t, NEGATIVE);
  const pos = countHits(t, POSITIVE);
  const urg = countHits(t, URGENCY);

  const raw = pos.count * 1.0 - neg.count * 1.3 - urg.count * 0.4;
  const score = Math.max(-100, Math.min(100, Math.round(raw * 14)));
  return {
    score,
    mood: moodOf(score),
    signals: Array.from(new Set([...neg.matched, ...urg.matched, ...pos.matched])).slice(0, 6),
    urgent: urg.count > 0,
  };
}

function moodOf(score: number): Mood {
  if (score >= 25) return "positive";
  if (score >= -15) return "neutral";
  if (score >= -55) return "concerned";
  return "frustrated";
}

interface ScoredComm {
  id: string;
  source: CommSource;
  client: string | null;
  date: string | null;
  text: string;
  excerpt: string;
  score: number;
  mood: Mood;
  signals: string[];
  urgent: boolean;
}

export interface ClientToneCard {
  name: string;
  toneScore: number;
  mood: Mood;
  trend: ToneTrend;
  messageCount: number;
  signals: string[];
  sampleQuote: string;
  concern: string | null; // LLM-generated, may be null
}

export interface ConcerningMessage {
  id: string;
  source: CommSource;
  client: string | null;
  date: string | null;
  excerpt: string;
  score: number;
  mood: Mood;
  urgent: boolean;
  signals: string[];
}

export interface SentimentData {
  generatedAt: string;
  hasLLM: boolean;
  analyzedCount: number;
  overallTone: number;
  overallMood: Mood;
  negativeCount: number;
  urgentCount: number;
  watchClients: number; // concerned or frustrated
  clients: ClientToneCard[];
  feed: ConcerningMessage[];
}

function excerptOf(text: string, signals: string[], max = 180): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const lower = clean.toLowerCase();
  let idx = -1;
  for (const s of signals) {
    const i = lower.indexOf(s);
    if (i !== -1 && (idx === -1 || i < idx)) idx = i;
  }
  const start = idx === -1 ? 0 : Math.max(0, idx - 50);
  return (start > 0 ? "…" : "") + clean.slice(start, start + max).trim() + "…";
}

export async function getSentimentData(): Promise<SentimentData> {
  const safe = async <T>(label: string, p: Promise<T[]>): Promise<T[]> => {
    try {
      return await p;
    } catch (err) {
      console.error(`[sentiment] source "${label}" unavailable:`, err);
      return [];
    }
  };

  const [clients, emails, slack, meetings, commitments] = await Promise.all([
    safe("clients", prisma.client.findMany({ select: { name: true } })),
    safe(
      "emails",
      prisma.emailThread.findMany({
        take: 400,
        orderBy: { receivedAt: "desc" },
        select: { id: true, subject: true, body: true, from: true, receivedAt: true },
      }),
    ),
    safe(
      "slack",
      prisma.slackMessage.findMany({
        take: 400,
        orderBy: { timestamp: "desc" },
        select: { id: true, text: true, timestamp: true },
      }),
    ),
    safe(
      "meetings",
      prisma.meeting.findMany({
        take: 200,
        orderBy: { createdAt: "desc" },
        select: { id: true, title: true, summary: true, createdAt: true },
      }),
    ),
    safe(
      "commitments",
      prisma.commitment.findMany({
        take: 1000,
        orderBy: { updatedAt: "desc" },
        select: { id: true, sourceQuote: true, sourceText: true, client: true, updatedAt: true },
      }),
    ),
  ]);

  const clientNames = clients.map((c) => c.name).filter((n) => n && n.length >= 3);
  const attribute = (text: string, fallback?: string | null): string | null => {
    if (fallback) return fallback;
    const lower = text.toLowerCase();
    for (const name of clientNames) {
      if (lower.includes(name.toLowerCase())) return name;
    }
    return null;
  };

  const comms: ScoredComm[] = [];
  const addComm = (
    id: string,
    source: CommSource,
    text: string,
    date: Date | null,
    clientHint?: string | null,
  ) => {
    const trimmed = (text || "").trim();
    if (!trimmed) return;
    const a = analyzeTone(trimmed);
    comms.push({
      id,
      source,
      client: attribute(trimmed, clientHint),
      date: date ? date.toISOString() : null,
      text: trimmed,
      excerpt: excerptOf(trimmed, a.signals),
      score: a.score,
      mood: a.mood,
      signals: a.signals,
      urgent: a.urgent,
    });
  };

  for (const e of emails) addComm(e.id, "email", `${e.subject} ${e.body}`, e.receivedAt);
  for (const s of slack) addComm(s.id, "slack", s.text, s.timestamp);
  for (const m of meetings) addComm(m.id, "meeting", `${m.title ?? ""} ${m.summary ?? ""}`, m.createdAt);
  for (const c of commitments)
    addComm(c.id, "commitment", c.sourceQuote || c.sourceText || "", c.updatedAt, c.client);

  const analyzedCount = comms.length;
  const negativeCount = comms.filter((c) => c.score < -15).length;
  const urgentCount = comms.filter((c) => c.urgent).length;
  const overallTone = analyzedCount
    ? Math.round(comms.reduce((s, c) => s + c.score, 0) / analyzedCount)
    : 0;

  // --- per-client rollup ------------------------------------------------------
  const byClient = new Map<string, ScoredComm[]>();
  for (const c of comms) {
    if (!c.client) continue;
    const arr = byClient.get(c.client) ?? [];
    arr.push(c);
    byClient.set(c.client, arr);
  }

  let clientCards: ClientToneCard[] = [];
  for (const [name, list] of byClient) {
    const toneScore = Math.round(list.reduce((s, c) => s + c.score, 0) / list.length);
    // Trend: recent half vs older half by date.
    const dated = [...list].sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
    const mid = Math.floor(dated.length / 2);
    let trend: ToneTrend = "stable";
    if (dated.length >= 4) {
      const olderAvg = avg(dated.slice(0, mid).map((c) => c.score));
      const recentAvg = avg(dated.slice(mid).map((c) => c.score));
      if (recentAvg > olderAvg + 12) trend = "improving";
      else if (recentAvg < olderAvg - 12) trend = "worsening";
    }
    const worst = [...list].sort((a, b) => a.score - b.score)[0];
    clientCards.push({
      name,
      toneScore,
      mood: moodOf(toneScore),
      trend,
      messageCount: list.length,
      signals: Array.from(new Set(list.flatMap((c) => c.signals))).slice(0, 6),
      sampleQuote: worst?.excerpt ?? "",
      concern: null,
    });
  }
  // Most-concerning first.
  clientCards.sort((a, b) => a.toneScore - b.toneScore);

  // --- optional LLM "what's the concern" for the worst few --------------------
  if (hasApiKey()) {
    const targets = clientCards.filter((c) => c.mood === "concerned" || c.mood === "frustrated").slice(0, 5);
    await Promise.all(
      targets.map(async (card) => {
        const list = (byClient.get(card.name) ?? [])
          .sort((a, b) => a.score - b.score)
          .slice(0, 6)
          .map((c) => `- ${c.excerpt}`)
          .join("\n");
        card.concern = await summarizeConcern(card.name, list).catch(() => null);
      }),
    );
  }

  // --- escalation feed --------------------------------------------------------
  const feed: ConcerningMessage[] = comms
    .filter((c) => c.score < -15 || c.urgent)
    .sort((a, b) => a.score - b.score || (a.urgent === b.urgent ? 0 : a.urgent ? -1 : 1))
    .slice(0, 25)
    .map((c) => ({
      id: c.id,
      source: c.source,
      client: c.client,
      date: c.date,
      excerpt: c.excerpt,
      score: c.score,
      mood: c.mood,
      urgent: c.urgent,
      signals: c.signals,
    }));

  return {
    generatedAt: new Date().toISOString(),
    hasLLM: hasApiKey(),
    analyzedCount,
    overallTone,
    overallMood: moodOf(overallTone),
    negativeCount,
    urgentCount,
    watchClients: clientCards.filter((c) => c.mood === "concerned" || c.mood === "frustrated").length,
    clients: clientCards.slice(0, 30),
    feed,
  };
}

function avg(nums: number[]): number {
  return nums.length ? nums.reduce((s, n) => s + n, 0) / nums.length : 0;
}

async function summarizeConcern(client: string, excerpts: string): Promise<string> {
  if (!excerpts.trim()) return "";
  const system = `You analyze client communications. In ONE concise sentence (max 20 words), state what ${client} appears concerned or frustrated about, based ONLY on the excerpts. If nothing negative stands out, reply exactly "No notable concerns." Do not add quotes or preamble.`;
  const llm = getAnthropic();
  const message = await llm.messages.create({
    model: MODEL,
    max_tokens: 80,
    system,
    messages: [{ role: "user", content: excerpts }],
  });
  return message.content
    .map((b) => (b.type === "text" ? b.text : ""))
    .join("")
    .trim();
}

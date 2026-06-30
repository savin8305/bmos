import { prisma } from "./prisma";
import { getAnthropic, MODEL, hasApiKey } from "./anthropic";

/**
 * Phase 13 — Recall: unified memory search across the whole OS.
 *
 * Global search was shallow and per-entity. Recall builds a single searchable
 * corpus over commitments, meetings, clients, projects, invoices, email threads
 * and Slack messages, ranks by keyword relevance + recency, and (when an LLM is
 * configured) synthesizes a cited answer from the top hits. Computed live, no
 * index table — fine at single-tenant scale.
 */

export type RecallType =
  | "commitment"
  | "meeting"
  | "client"
  | "project"
  | "invoice"
  | "email"
  | "slack";

export interface RecallHit {
  id: string;
  type: RecallType;
  title: string;
  snippet: string;
  link: string | null;
  date: string | null;
  score: number;
}

export interface RecallResult {
  query: string;
  answer: string | null;
  hasLLM: boolean;
  totalHits: number;
  counts: Record<RecallType, number>;
  hits: RecallHit[];
}

const STOPWORDS = new Set([
  "the", "and", "for", "are", "was", "were", "what", "when", "who", "whom", "did", "does",
  "with", "from", "that", "this", "have", "has", "had", "our", "your", "their", "about",
  "any", "all", "how", "why", "where", "which", "into", "out", "not",
]);

function terms(query: string): string[] {
  return Array.from(
    new Set(
      query
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((t) => t.length > 2 && !STOPWORDS.has(t)),
    ),
  );
}

function scoreText(haystack: string, title: string, qterms: string[]): number {
  if (!qterms.length) return 0;
  const hay = haystack.toLowerCase();
  const ttl = title.toLowerCase();
  let score = 0;
  for (const t of qterms) {
    const inBody = hay.split(t).length - 1;
    const inTitle = ttl.split(t).length - 1;
    score += inBody + inTitle * 3;
  }
  return score;
}

function snippetFor(body: string, qterms: string[], max = 180): string {
  if (!body) return "";
  const lower = body.toLowerCase();
  let idx = -1;
  for (const t of qterms) {
    const i = lower.indexOf(t);
    if (i !== -1 && (idx === -1 || i < idx)) idx = i;
  }
  const start = idx === -1 ? 0 : Math.max(0, idx - 40);
  const slice = body.slice(start, start + max).replace(/\s+/g, " ").trim();
  return (start > 0 ? "…" : "") + slice + (start + max < body.length ? "…" : "");
}

export async function recall(query: string, limit = 30): Promise<RecallResult> {
  const qterms = terms(query);
  const counts: Record<RecallType, number> = {
    commitment: 0,
    meeting: 0,
    client: 0,
    project: 0,
    invoice: 0,
    email: 0,
    slack: 0,
  };

  const empty: RecallResult = {
    query,
    answer: null,
    hasLLM: hasApiKey(),
    totalHits: 0,
    counts,
    hits: [],
  };
  if (!qterms.length) return empty;

  // Each source is fetched independently and degrades gracefully: if a table or
  // column is missing (e.g. the DB is behind the schema), that source returns []
  // instead of failing the whole search.
  const safe = async <T>(label: string, p: Promise<T[]>): Promise<T[]> => {
    try {
      return await p;
    } catch (err) {
      console.error(`[recall] source "${label}" unavailable:`, err);
      return [];
    }
  };

  const [commitments, meetings, clients, projects, invoices, emails, slack] = await Promise.all([
    safe("commitments", prisma.commitment.findMany({ take: 1000, orderBy: { updatedAt: "desc" } })),
    safe("meetings", prisma.meeting.findMany({ take: 500, orderBy: { createdAt: "desc" } })),
    safe("clients", prisma.client.findMany({ take: 1000 })),
    safe("projects", prisma.project.findMany({ take: 1000 })),
    safe("invoices", prisma.invoice.findMany({ take: 1000, orderBy: { issueDate: "desc" } })),
    safe("emails", prisma.emailThread.findMany({ take: 800, orderBy: { receivedAt: "desc" } })),
    safe("slack", prisma.slackMessage.findMany({ take: 800, orderBy: { timestamp: "desc" } })),
  ]);

  const hits: RecallHit[] = [];
  const push = (
    type: RecallType,
    id: string,
    title: string,
    body: string,
    link: string | null,
    date: Date | null,
  ) => {
    const score = scoreText(`${title} ${body}`, title, qterms);
    if (score <= 0) return;
    hits.push({
      id,
      type,
      title,
      snippet: snippetFor(body || title, qterms),
      link,
      date: date ? date.toISOString() : null,
      score,
    });
  };

  for (const c of commitments) {
    push(
      "commitment",
      c.id,
      c.task,
      [c.owner, c.client, c.project, c.sourceQuote, c.sourceText, c.status].filter(Boolean).join(" "),
      "/dashboard",
      c.updatedAt,
    );
  }
  for (const m of meetings) {
    const topics = Array.isArray(m.keyTopics) ? (m.keyTopics as string[]).join(" ") : "";
    const decisions = Array.isArray(m.keyDecisions) ? (m.keyDecisions as string[]).join(" ") : "";
    push(
      "meeting",
      m.id,
      m.title || `${m.platform} meeting`,
      [m.summary, topics, decisions, m.organizer].filter(Boolean).join(" "),
      `/meetings/${m.id}`,
      m.createdAt,
    );
  }
  for (const c of clients) {
    push("client", c.id, c.name, [c.industry, c.status, c.email].filter(Boolean).join(" "), "/clients", c.createdAt);
  }
  for (const p of projects) {
    push("project", p.id, p.name, p.status, "/graph", p.createdAt);
  }
  for (const i of invoices) {
    push(
      "invoice",
      i.id,
      `${i.invoiceNumber} — ${i.clientName}`,
      [i.description, i.notes, i.status, String(i.amount)].filter(Boolean).join(" "),
      "/revenue",
      i.issueDate,
    );
  }
  for (const e of emails) {
    push("email", e.id, e.subject, [e.from, e.to, e.body].filter(Boolean).join(" "), null, e.receivedAt);
  }
  for (const s of slack) {
    push("slack", s.id, `#${s.channel} — ${s.user}`, s.text, null, s.timestamp);
  }

  // Rank by score, break ties by recency.
  hits.sort((a, b) => b.score - a.score || (b.date ?? "").localeCompare(a.date ?? ""));
  const top = hits.slice(0, limit);
  for (const h of top) counts[h.type]++;

  let answer: string | null = null;
  if (hasApiKey() && top.length > 0) {
    answer = await synthesize(query, top.slice(0, 12)).catch((err) => {
      console.error("[recall] synthesis failed:", err);
      return null;
    });
  }

  return {
    query,
    answer,
    hasLLM: hasApiKey(),
    totalHits: hits.length,
    counts,
    hits: top,
  };
}

async function synthesize(query: string, top: RecallHit[]): Promise<string> {
  const context = top
    .map((h, i) => `[${i + 1}] (${h.type}) ${h.title}\n${h.snippet}`)
    .join("\n\n");
  const system = `You are the business's memory. Answer the user's question using ONLY the numbered context below. Be concise and specific — name people, clients, amounts, and dates when present. Cite sources inline like [1], [2]. If the context doesn't contain the answer, say so plainly. Do not invent facts.

CONTEXT:
${context}`;
  const llm = getAnthropic();
  const message = await llm.messages.create({
    model: MODEL,
    max_tokens: 700,
    system,
    messages: [{ role: "user", content: query }],
  });
  return message.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
}

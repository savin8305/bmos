import { prisma } from "./prisma";
import { getIntegration, getMetadata, mergeMetadata } from "./integrations";
import { graphGetAll } from "./microsoft/client";
import { extractCommitments, saveExtractedCommitments } from "./extract";
import { extractAndSaveIndustryRecords } from "./industry-extraction";
import { outlookSystem } from "./prompts";

/**
 * Phase 9 — Outlook email pipeline (fetch-based via Microsoft Graph, zero deps).
 * Mirrors lib/gmail.ts: pull recent messages into EmailThread (source="outlook"),
 * then turn unprocessed threads into commitments. Tokens + sync state live in the
 * shared "microsoft" integration row, so Outlook/Calendar/Teams share one login.
 */

interface GraphRecipient {
  emailAddress?: { name?: string; address?: string };
}
interface GraphMessage {
  id: string;
  subject?: string;
  bodyPreview?: string;
  body?: { contentType?: string; content?: string };
  from?: GraphRecipient;
  toRecipients?: GraphRecipient[];
  receivedDateTime?: string;
  isDraft?: boolean;
}

interface ParsedEmail {
  outlookId: string;
  subject: string;
  from: string;
  to: string;
  body: string;
  receivedAt: Date;
}

/** Returns true once the user has connected Microsoft AND granted Mail.Read. */
export async function outlookGranted(): Promise<boolean> {
  if (!(await getIntegration("microsoft"))) return false;
  const meta = (await getMetadata("microsoft")) as Record<string, unknown>;
  return String(meta.scopes ?? "")
    .toLowerCase()
    .includes("mail.read");
}

/** Strip HTML to readable plain text without any dependency. */
export function htmlToText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<head[\s\S]*?<\/head>/gi, " ")
    .replace(/<\/(p|div|li|tr|h[1-6]|blockquote)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n: string) => {
      const code = Number(n);
      return Number.isFinite(code) ? String.fromCharCode(code) : "";
    })
    .replace(/\r/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function fmtAddress(r?: GraphRecipient): string {
  const name = r?.emailAddress?.name?.trim();
  const addr = r?.emailAddress?.address?.trim();
  if (name && addr) return `${name} <${addr}>`;
  return addr || name || "";
}

function parseMessage(m: GraphMessage): ParsedEmail {
  const raw = m.body?.content ?? m.bodyPreview ?? "";
  const text = (m.body?.contentType ?? "").toLowerCase() === "html" ? htmlToText(raw) : raw;
  return {
    outlookId: m.id,
    subject: m.subject?.trim() || "(no subject)",
    from: fmtAddress(m.from),
    to: (m.toRecipients ?? []).map(fmtAddress).filter(Boolean).join(", "),
    body: text.slice(0, 8000),
    receivedAt: m.receivedDateTime ? new Date(m.receivedDateTime) : new Date(),
  };
}

function isBusinessEmail(email: ParsedEmail): boolean {
  const body = email.body.toLowerCase();
  if (body.length < 40) return false;
  if (/\bunsubscribe\b/.test(body)) return false; // newsletters/promos
  if (/no-?reply@/.test(email.from.toLowerCase())) return false;
  return true;
}

const SELECT = "id,subject,bodyPreview,body,from,toRecipients,receivedDateTime,isDraft";

async function fetchFolder(folder: string, sinceIso: string, top: number): Promise<GraphMessage[]> {
  return graphGetAll<GraphMessage>(
    `/me/mailFolders/${folder}/messages`,
    {
      $select: SELECT,
      $top: String(Math.min(top, 50)),
      $orderby: "receivedDateTime desc",
      $filter: `receivedDateTime ge ${sinceIso}`,
    },
    // Cap pages so a busy mailbox can't run unbounded.
    Math.ceil(top / 50) + 1,
  );
}

/**
 * Pull recent Outlook messages (inbox, plus sent items if enabled) and store new
 * ones as EmailThread rows with source="outlook". Returns the count of new rows.
 */
export async function syncOutlook(maxResults = 50): Promise<number> {
  const meta = (await getMetadata("microsoft")) as Record<string, unknown>;
  const includeSent = Boolean(meta.outlookIncludeSent);
  const sinceIso = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

  const folders = ["inbox", ...(includeSent ? ["sentitems"] : [])];
  const messages: GraphMessage[] = [];
  for (const f of folders) messages.push(...(await fetchFolder(f, sinceIso, maxResults)));

  let saved = 0;
  for (const m of messages) {
    if (!m.id || m.isDraft) continue;
    const existing = await prisma.emailThread.findUnique({ where: { outlookId: m.id } });
    if (existing) continue;

    const email = parseMessage(m);
    if (!isBusinessEmail(email)) continue;

    await prisma.emailThread.create({ data: { ...email, source: "outlook" } });
    saved++;
  }

  await mergeMetadata("microsoft", { outlookLastSyncedAt: new Date().toISOString() });
  return saved;
}

/** Process unprocessed Outlook EmailThreads (bounded batch) into commitments. */
export async function processOutlook(
  limit = 10,
): Promise<{ processed: number; found: number; saved: number }> {
  const threads = await prisma.emailThread.findMany({
    where: { processed: false, source: "outlook" },
    orderBy: { receivedAt: "desc" },
    take: limit,
  });

  let found = 0;
  let saved = 0;
  for (const t of threads) {
    const text = `Subject: ${t.subject}\nFrom: ${t.from}\nTo: ${t.to}\nDate: ${t.receivedAt.toISOString()}\n\n${t.body}`;
    try {
      const items = await extractCommitments({ system: outlookSystem(), text });
      found += items.length;
      const res = await saveExtractedCommitments(items, {
        sourceType: "outlook",
        sourceTextFallback: t.subject,
      });
      saved += res.saved;
      await extractAndSaveIndustryRecords({ text, sourceType: "outlook" }).catch(() => undefined);
    } catch (err) {
      console.error("[outlook] process thread failed:", err);
    }
    await prisma.emailThread.update({ where: { id: t.id }, data: { processed: true } });
  }

  if (threads.length) {
    const meta = (await getMetadata("microsoft")) as Record<string, unknown>;
    await mergeMetadata("microsoft", {
      outlookItemsProcessed: (Number(meta.outlookItemsProcessed) || 0) + threads.length,
      outlookCommitmentsFound: (Number(meta.outlookCommitmentsFound) || 0) + saved,
    });
  }

  return { processed: threads.length, found, saved };
}

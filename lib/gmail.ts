import { gmailClient, mergeMetadata, getMetadata } from "./integrations";
import { prisma } from "./prisma";
import { extractCommitments, saveExtractedCommitments } from "./extract";
import { extractAndSaveIndustryRecords } from "./industry-extraction";
import { gmailSystem } from "./prompts";

interface ParsedEmail {
  gmailId: string;
  subject: string;
  from: string;
  to: string;
  body: string;
  receivedAt: Date;
}

function header(headers: { name?: string | null; value?: string | null }[], name: string): string {
  return headers.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value ?? "";
}

/** Recursively pull the best plain-text body out of a Gmail message payload. */
function extractBody(payload: any): string {
  if (!payload) return "";
  if (payload.body?.data && (payload.mimeType === "text/plain" || !payload.parts)) {
    try {
      return Buffer.from(payload.body.data, "base64url").toString("utf8");
    } catch {
      return "";
    }
  }
  if (payload.parts) {
    // Prefer text/plain, fall back to the first part with data.
    const plain = payload.parts.find((p: any) => p.mimeType === "text/plain");
    if (plain?.body?.data) {
      try {
        return Buffer.from(plain.body.data, "base64url").toString("utf8");
      } catch {
        /* ignore */
      }
    }
    for (const part of payload.parts) {
      const nested = extractBody(part);
      if (nested) return nested;
    }
  }
  return "";
}

function isBusinessEmail(email: ParsedEmail): boolean {
  const body = email.body.toLowerCase();
  if (body.length < 40) return false;
  if (/\bunsubscribe\b/.test(body)) return false; // newsletters/promos
  if (/no-?reply@/.test(email.from.toLowerCase())) return false;
  return true;
}

/**
 * Fetch recent primary-inbox emails from Gmail and store new ones as
 * EmailThread rows. Returns the number of new emails saved.
 */
export async function syncGmail(maxResults = 50): Promise<number> {
  const gmail = await gmailClient();
  const list = await gmail.users.messages.list({
    userId: "me",
    maxResults,
    q: "category:primary -in:spam -in:chats newer_than:30d",
  });
  const messages = list.data.messages ?? [];

  let saved = 0;
  for (const m of messages) {
    if (!m.id) continue;
    const existing = await prisma.emailThread.findUnique({ where: { gmailId: m.id } });
    if (existing) continue;

    const full = await gmail.users.messages.get({ userId: "me", id: m.id, format: "full" });
    const payload = full.data.payload;
    const headers = (payload?.headers ?? []) as { name?: string | null; value?: string | null }[];
    const email: ParsedEmail = {
      gmailId: m.id,
      subject: header(headers, "Subject") || "(no subject)",
      from: header(headers, "From"),
      to: header(headers, "To"),
      body: extractBody(payload).slice(0, 8000),
      receivedAt: full.data.internalDate
        ? new Date(Number(full.data.internalDate))
        : new Date(),
    };
    if (!isBusinessEmail(email)) continue;

    await prisma.emailThread.create({ data: email });
    saved++;
  }

  await mergeMetadata("gmail", { lastSyncedAt: new Date().toISOString() });
  return saved;
}

/** Process unprocessed EmailThreads (in a bounded batch) into commitments. */
export async function processGmail(limit = 10): Promise<{ processed: number; found: number; saved: number }> {
  const threads = await prisma.emailThread.findMany({
    where: { processed: false, source: "gmail" },
    orderBy: { receivedAt: "desc" },
    take: limit,
  });

  let found = 0;
  let saved = 0;
  for (const t of threads) {
    const text = `Subject: ${t.subject}\nFrom: ${t.from}\nTo: ${t.to}\nDate: ${t.receivedAt.toISOString()}\n\n${t.body}`;
    try {
      const items = await extractCommitments({ system: gmailSystem(), text });
      found += items.length;
      const res = await saveExtractedCommitments(items, {
        sourceType: "gmail",
        sourceTextFallback: t.subject,
      });
      saved += res.saved;
      // Industry-aware pass (no-op unless a module is selected).
      await extractAndSaveIndustryRecords({ text, sourceType: "gmail" }).catch(() => undefined);
    } catch (err) {
      console.error("[gmail] process thread failed:", err);
    }
    await prisma.emailThread.update({ where: { id: t.id }, data: { processed: true } });
  }

  if (threads.length) {
    const meta = await getMetadata("gmail");
    await mergeMetadata("gmail", {
      itemsProcessed: (meta.itemsProcessed ?? 0) + threads.length,
      commitmentsFound: (meta.commitmentsFound ?? 0) + saved,
    });
  }

  return { processed: threads.length, found, saved };
}

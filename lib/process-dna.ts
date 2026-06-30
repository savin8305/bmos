import { prisma } from "./prisma";
import { isOverdue } from "./dates";
import { differenceInDays } from "date-fns";

/**
 * Phase 7.2 — Process DNA (heuristic).
 * Businesses rarely document processes, but recurring work leaves a signature.
 * We cluster commitments by a normalized "action signature" (verb/object,
 * with client & project names stripped out) and surface the ones that recur —
 * who runs them, how reliably, and whether they're a single-point-of-failure.
 */

const STOPWORDS = new Set([
  "the", "a", "an", "to", "for", "of", "and", "or", "with", "on", "in", "at", "by", "from",
  "send", "please", "need", "needs", "will", "should", "make", "get", "do", "is", "are", "be",
  "this", "that", "their", "our", "your", "my", "his", "her", "it", "as", "up", "out",
]);

function signatureOf(task: string, names: Set<string>): string {
  const words = task
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w) && !names.has(w));
  return words.slice(0, 3).sort().join(" ");
}

export interface DetectedProcess {
  name: string;
  detectedFrom: number;
  owners: string[];
  primaryOwner: string;
  avgDurationDays: number | null;
  successRate: number; // 0-100
  lastInstanceDays: number | null;
  risk: "active" | "at_risk";
  riskReason: string;
}

export async function detectProcesses(): Promise<DetectedProcess[]> {
  const [commitments, clients, projects] = await Promise.all([
    prisma.commitment.findMany({
      select: { task: true, owner: true, status: true, deadline: true, createdAt: true, updatedAt: true },
    }),
    prisma.client.findMany({ select: { name: true } }),
    prisma.project.findMany({ select: { name: true } }),
  ]);

  // Names to strip from signatures so "send proposal to Acme" and "...to Beta" cluster.
  const names = new Set<string>();
  for (const c of [...clients, ...projects]) {
    for (const w of c.name.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/)) {
      if (w.length > 2) names.add(w);
    }
  }

  const groups = new Map<string, typeof commitments>();
  for (const c of commitments) {
    const sig = signatureOf(c.task, names);
    if (!sig) continue;
    const arr = groups.get(sig) ?? [];
    arr.push(c);
    groups.set(sig, arr);
  }

  const processes: DetectedProcess[] = [];
  for (const [sig, items] of groups) {
    if (items.length < 2) continue; // recurring = at least twice

    const ownerCounts = new Map<string, number>();
    for (const i of items) ownerCounts.set(i.owner, (ownerCounts.get(i.owner) ?? 0) + 1);
    const owners = Array.from(ownerCounts.keys());
    const primaryOwner = [...ownerCounts.entries()].sort((a, b) => b[1] - a[1])[0][0];

    const doneOnes = items.filter((i) => i.status === "done");
    const durations = doneOnes.map((i) => differenceInDays(new Date(i.updatedAt), new Date(i.createdAt)));
    const avgDurationDays = durations.length
      ? Math.max(0, Math.round(durations.reduce((s, n) => s + n, 0) / durations.length))
      : null;

    const failed = items.filter((i) => isOverdue(i.deadline, i.status)).length;
    const successRate = Math.round((1 - failed / items.length) * 100);

    const lastTs = Math.max(...items.map((i) => new Date(i.createdAt).getTime()));
    const lastInstanceDays = differenceInDays(new Date(), new Date(lastTs));

    const singleOwner = owners.length === 1;
    processes.push({
      name: sig.replace(/\b\w/g, (m) => m.toUpperCase()),
      detectedFrom: items.length,
      owners,
      primaryOwner,
      avgDurationDays,
      successRate,
      lastInstanceDays,
      risk: singleOwner || successRate < 60 ? "at_risk" : "active",
      riskReason: singleOwner
        ? `Only ${primaryOwner} runs this — no backup`
        : successRate < 60
          ? `${100 - successRate}% of instances run late`
          : "Healthy — shared and reliable",
    });
  }

  return processes.sort((a, b) => b.detectedFrom - a.detectedFrom).slice(0, 12);
}

import { prisma } from "./prisma";
import { getPredictionData } from "./predictions";
import { isOverdue } from "./dates";

/**
 * Phase 8.2 — persistence + accuracy feedback loop.
 * snapshot() persists the live predictions (deduped by key); resolve() checks
 * outcomes over time; feedback() lets the founder confirm; accuracy is tracked
 * per type so predictions sharpen for this specific business.
 */

interface UpsertRow {
  type: string;
  entityType?: string | null;
  entityId?: string | null;
  title: string;
  detail?: string | null;
  confidence: number;
  probability?: number | null;
  horizonDays: number;
}

async function bumpAccuracy(type: string, correct: boolean) {
  // findFirst (not findUnique) + create/update-by-id so the tenant interceptor
  // scopes the read and stamps businessId on the write — accuracy is per-tenant.
  const existing = await prisma.predictionAccuracy.findFirst({ where: { predictionType: type } });
  const totalMade = (existing?.totalMade ?? 0) + 1;
  const c = (existing?.correct ?? 0) + (correct ? 1 : 0);
  const w = (existing?.wrong ?? 0) + (correct ? 0 : 1);
  const stats = { totalMade, correct: c, wrong: w, accuracyRate: c / totalMade };
  if (existing) {
    await prisma.predictionAccuracy.update({ where: { id: existing.id }, data: stats });
  } else {
    await prisma.predictionAccuracy.create({ data: { predictionType: type, ...stats } });
  }
}

async function markResolved(id: string, type: string, wasCorrect: boolean | null) {
  await prisma.prediction.update({
    where: { id },
    data: { status: "resolved", wasCorrect, resolvedAt: new Date() },
  });
  if (wasCorrect !== null) await bumpAccuracy(type, wasCorrect);
}

/** Auto-resolve predictions whose outcome is now knowable. */
export async function resolvePredictions(): Promise<number> {
  let resolved = 0;

  const deadlineRisks = await prisma.prediction.findMany({
    where: { status: "active", type: "deadline_risk" },
  });
  for (const p of deadlineRisks) {
    if (!p.entityId) continue;
    const c = await prisma.commitment.findUnique({ where: { id: p.entityId } });
    if (!c || c.status === "cancelled") {
      await markResolved(p.id, p.type, null);
      resolved++;
      continue;
    }
    const predictedMiss = (p.probability ?? 0) >= 50;
    if (c.status === "done") {
      const missed = c.deadline ? new Date(c.updatedAt) > new Date(c.deadline) : false;
      await markResolved(p.id, p.type, predictedMiss === missed);
      resolved++;
    } else if (isOverdue(c.deadline, c.status)) {
      // It has now missed → the "miss" prediction was right; "no miss" was wrong.
      await markResolved(p.id, p.type, predictedMiss);
      resolved++;
    }
  }

  const churn = await prisma.prediction.findMany({ where: { status: "active", type: "churn_risk" } });
  for (const p of churn) {
    if (!p.entityId) continue;
    const cl = await prisma.client.findUnique({ where: { id: p.entityId } });
    if (!cl) {
      await markResolved(p.id, p.type, null);
      resolved++;
      continue;
    }
    if (cl.status === "churned") {
      await markResolved(p.id, p.type, (p.probability ?? 0) >= 50);
      resolved++;
    }
  }

  return resolved;
}

/** Persist the current live predictions, then auto-resolve what we can. */
export async function snapshotPredictions(): Promise<{ saved: number; resolved: number }> {
  const data = await getPredictionData();
  let saved = 0;

  const upsert = async (key: string, row: UpsertRow) => {
    // findFirst (not findUnique) + create/update-by-id so the tenant interceptor
    // scopes the read and stamps businessId — `key` is unique PER tenant now.
    const existing = await prisma.prediction.findFirst({ where: { key } });
    if (existing) {
      await prisma.prediction.update({
        where: { id: existing.id },
        data: {
          type: row.type,
          entityType: row.entityType ?? null,
          entityId: row.entityId ?? null,
          title: row.title,
          detail: row.detail ?? null,
          confidence: row.confidence,
          probability: row.probability ?? null,
          horizonDays: row.horizonDays,
          // re-activate if it had been resolved but is live again
          status: "active",
        },
      });
    } else {
      await prisma.prediction.create({ data: { key, ...row } });
    }
    saved++;
  };

  await upsert("health", {
    type: "health",
    title: `Business Health ${data.health.score}/100 (${data.health.label})`,
    detail: data.health.components.map((c) => `${c.label} ${c.value}`).join(", "),
    confidence: 80,
    probability: data.health.score,
    horizonDays: 30,
  });
  for (const c of data.churn.slice(0, 20)) {
    await upsert(`churn:${c.clientId}`, {
      type: "churn_risk",
      entityType: "Client",
      entityId: c.clientId,
      title: `${c.name} — churn risk ${c.probability}%`,
      detail: c.signals.join("; "),
      confidence: c.probability,
      probability: c.probability,
      horizonDays: 60,
    });
  }
  for (const d of data.deadlineRisks) {
    await upsert(`deadline:${d.id}`, {
      type: "deadline_risk",
      entityType: "Commitment",
      entityId: d.id,
      title: d.task,
      detail: `${d.owner} · ${d.factors.join("; ")}`,
      confidence: d.probability,
      probability: d.probability,
      horizonDays: 14,
    });
  }
  for (const w of data.warnings) {
    await upsert(`warning:${w.id}`, {
      type: "early_warning",
      title: w.title,
      detail: w.detail,
      confidence: w.confidence,
      horizonDays: 30,
    });
  }

  const resolved = await resolvePredictions();
  return { saved, resolved };
}

export async function recordFeedback(id: string, correct: boolean): Promise<void> {
  const p = await prisma.prediction.findUnique({ where: { id } });
  if (!p) throw new Error("Prediction not found.");
  await prisma.prediction.update({
    where: { id },
    data: { status: "resolved", wasCorrect: correct, resolvedAt: new Date() },
  });
  await bumpAccuracy(p.type, correct);
}

export async function getAccuracyAndHistory() {
  const [accuracy, recent, activeList] = await Promise.all([
    prisma.predictionAccuracy.findMany({ orderBy: { totalMade: "desc" } }),
    prisma.prediction.findMany({ where: { status: "resolved" }, orderBy: { resolvedAt: "desc" }, take: 10 }),
    prisma.prediction.findMany({ where: { status: "active" }, orderBy: { confidence: "desc" }, take: 20 }),
  ]);
  const overall = accuracy.reduce(
    (a, r) => ({ total: a.total + r.totalMade, correct: a.correct + r.correct }),
    { total: 0, correct: 0 },
  );
  return {
    accuracy,
    recent,
    activeList,
    overallRate: overall.total ? Math.round((overall.correct / overall.total) * 100) : null,
    totalResolved: overall.total,
  };
}

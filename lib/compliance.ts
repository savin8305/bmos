/**
 * Phase 5 — Governance: compliance report builder.
 * Summarizes "our AI usage is controlled and traceable" over a date range:
 * who/what acted, approval outcomes, data changes, AI accuracy, and any
 * low-confidence items that were never reviewed.
 */

import { prisma } from "./prisma";
import type { ComplianceReport } from "./types";

export async function buildComplianceReport(from: Date, to: Date): Promise<ComplianceReport> {
  const range = { gte: from, lte: to };

  const [logs, approvals, extractions, flagged] = await Promise.all([
    prisma.auditLog.findMany({ where: { createdAt: range } }),
    prisma.approvalRequest.findMany({ where: { createdAt: range }, select: { status: true } }),
    prisma.aIOutput.findMany({
      where: { outputType: "commitment_extraction", createdAt: range },
      select: { verificationStatus: true },
    }),
    prisma.aIOutput.findMany({
      where: { confidenceScore: { lt: 50 }, verificationStatus: "unverified", createdAt: range },
      select: { id: true, sourceType: true, confidenceScore: true, createdAt: true },
      orderBy: { confidenceScore: "asc" },
      take: 100,
    }),
  ]);

  // By actor.
  const byActor: ComplianceReport["byActor"] = { human: 0, ai_agents: {}, system: 0, integration: 0 };
  for (const l of logs) {
    if (l.actorType === "user") byActor.human++;
    else if (l.actorType === "system") byActor.system++;
    else if (l.actorType === "integration") byActor.integration++;
    else if (l.actorType === "ai_agent") byActor.ai_agents[l.actorId] = (byActor.ai_agents[l.actorId] ?? 0) + 1;
  }

  // Data changes by entity type.
  const dataChanges: ComplianceReport["dataChanges"] = {};
  for (const l of logs) {
    if (l.action !== "create" && l.action !== "update" && l.action !== "delete") continue;
    const e = (dataChanges[l.entityType] ??= { creates: 0, updates: 0, deletes: 0 });
    if (l.action === "create") e.creates++;
    else if (l.action === "update") e.updates++;
    else e.deletes++;
  }

  // Approval stats.
  const approvalStats = {
    totalRequests: approvals.length,
    approved: approvals.filter((a) => a.status === "approved").length,
    rejected: approvals.filter((a) => a.status === "rejected").length,
    autoApproved: approvals.filter((a) => a.status === "auto_approved").length,
    expired: approvals.filter((a) => a.status === "expired").length,
    pending: approvals.filter((a) => a.status === "pending").length,
  };

  // AI accuracy (human-judged, honest — see feedback-stats route).
  const reviewed = extractions.filter((e) =>
    ["human_verified", "human_corrected", "rejected"].includes(e.verificationStatus),
  ).length;
  const correct = extractions.filter((e) => e.verificationStatus === "human_verified").length;
  const overallAccuracy = reviewed > 0 ? Math.round((correct / reviewed) * 100) : 0;

  return {
    period: { from: from.toISOString(), to: to.toISOString() },
    totalActions: logs.length,
    byActor,
    approvalStats,
    dataChanges,
    aiAccuracy: { overallAccuracy, totalScored: extractions.length },
    flaggedItems: flagged.map((f) => ({
      id: f.id,
      sourceType: f.sourceType,
      confidenceScore: f.confidenceScore,
      createdAt: f.createdAt.toISOString(),
    })),
  };
}

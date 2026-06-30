/** Phase 5 — Action Agents: shared helpers used by every agent. */

import { prisma } from "@/lib/prisma";
import { getAnthropic, MODEL, hasApiKey } from "@/lib/anthropic";
import { createApprovalRequest } from "@/lib/approval-engine";
import type { ActionType } from "@/lib/types";
import type { AgentRunContext } from "./types";

/** Single-tenant business name (no Business model yet). */
export function businessName(): string {
  return process.env.BUSINESS_NAME?.trim() || "our business";
}

/** Best-effort recovery of a single JSON object from a model response. */
export function parseJsonObject(text: string): Record<string, unknown> | null {
  const candidates: string[] = [text.trim()];
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) candidates.push(fenced[1].trim());
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start !== -1 && end !== -1 && end > start) candidates.push(text.slice(start, end + 1));
  for (const c of candidates) {
    try {
      const v = JSON.parse(c);
      if (v && typeof v === "object" && !Array.isArray(v)) return v as Record<string, unknown>;
    } catch {
      /* next */
    }
  }
  return null;
}

/** Ask Claude for a JSON object. Returns null when no API key or on failure. */
export async function draftJSON(system: string, user: string, maxTokens = 1024): Promise<Record<string, unknown> | null> {
  if (!hasApiKey()) return null;
  try {
    const llm = getAnthropic();
    const msg = await llm.messages.create({
      model: MODEL,
      max_tokens: maxTokens,
      system,
      messages: [{ role: "user", content: user }],
    });
    const raw = msg.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    return parseJsonObject(raw);
  } catch (err) {
    console.error("[agents] draftJSON failed:", err);
    return null;
  }
}

const DEDUPE_WINDOW_HOURS = 24 * 5; // don't re-propose the same target within 5 days

/**
 * Has this agent recently proposed an equivalent action (same dedupeKey)?
 * Prevents repeat spam across runs. Considers still-live requests only.
 */
export async function hasRecentProposal(actionType: string, dedupeKey: string): Promise<boolean> {
  const cutoff = new Date(Date.now() - DEDUPE_WINDOW_HOURS * 60 * 60 * 1000);
  const recent = await prisma.approvalRequest.findMany({
    where: {
      actionType,
      createdAt: { gte: cutoff },
      status: { in: ["pending", "approved", "auto_approved"] },
    },
    select: { actionPayload: true },
  });
  return recent.some((r) => {
    const p = r.actionPayload as Record<string, unknown> | null;
    return p?.dedupeKey === dedupeKey;
  });
}

export interface ProposeInput {
  actionType: ActionType;
  payload: Record<string, unknown>;
  reason: string;
  dedupeKey: string;
  confidenceScore?: number | null;
}

/**
 * Propose an action: dedupe, then create an ApprovalRequest attributed to the
 * agent. Returns "proposed" | "skipped". Auto-approved ids are collected on the
 * context so the orchestrator can execute them after the run.
 */
export async function propose(ctx: AgentRunContext, input: ProposeInput): Promise<"proposed" | "skipped"> {
  if (await hasRecentProposal(input.actionType, input.dedupeKey)) return "skipped";
  const request = await createApprovalRequest({
    requestedBy: `ai_agent:${ctx.agentId}`,
    actionType: input.actionType,
    actionPayload: { ...input.payload, dedupeKey: input.dedupeKey },
    reason: input.reason,
    confidenceScore: input.confidenceScore ?? null,
  });
  if (request.status === "auto_approved") ctx.autoApprovedIds.push(request.id);
  return "proposed";
}

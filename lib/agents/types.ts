/** Phase 5 — Action Agents: the agent architecture. */

import type { ActionType } from "@/lib/types";

export interface AgentTrigger {
  type: "schedule" | "event" | "threshold";
  config: Record<string, unknown>; // { cron: "0 9 * * *" } | { event: "invoice.overdue" } | { metric, operator, value }
  description: string;
}

export interface AgentActionDef {
  type: ActionType;
  requiresApproval: boolean; // default true; can be overridden by ApprovalSettings
}

/** Context handed to an agent's run(). */
export interface AgentRunContext {
  agentId: string;
  config: Record<string, unknown>;
  businessName: string;
  /** Ids of requests that were auto-approved during this run (orchestrator executes them). */
  autoApprovedIds: string[];
}

export interface AgentRunOutcome {
  proposed: number;
  skipped: number;
  details: string[];
}

export interface AgentDefinition {
  id: string; // "collections_agent"
  name: string; // "Collections Agent"
  description: string;
  icon: string; // lucide icon name (for the UI)
  example: string; // example of an action it might propose
  triggers: AgentTrigger[];
  actions: AgentActionDef[];
  defaultEnabled: boolean;
  run(ctx: AgentRunContext): Promise<AgentRunOutcome>;
}

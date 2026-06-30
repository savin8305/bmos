/** Task Delegation Agent — suggests an owner for unassigned commitments. */

import { prisma } from "@/lib/prisma";
import { propose, draftJSON } from "./shared";
import type { AgentDefinition, AgentRunContext, AgentRunOutcome } from "./types";

function systemPrompt(): string {
  return `You assign business tasks to the right team member. Given an unassigned task and history of who has handled similar tasks (especially for the same client), suggest the best owner.

Return ONLY a JSON object: { "owner": "name", "rationale": "one short sentence" }
If you cannot tell, return { "owner": null }.`;
}

async function run(ctx: AgentRunContext): Promise<AgentRunOutcome> {
  const since = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);

  const people = await prisma.person.findMany({ select: { name: true } });
  const known = new Set(people.map((p) => p.name.trim().toLowerCase()));

  const open = await prisma.commitment.findMany({
    where: { status: { in: ["open", "overdue"] }, createdAt: { gte: since } },
    orderBy: { createdAt: "desc" },
    take: 40,
  });
  const unassigned = open.filter((c) => {
    const o = c.owner.trim().toLowerCase();
    return o === "unassigned" || o === "" || !known.has(o);
  });

  let proposed = 0;
  let skipped = 0;
  const details: string[] = [];

  for (const c of unassigned) {
    // Who has handled similar work for this client before?
    const history = c.client
      ? await prisma.commitment.findMany({
          where: { client: c.client, owner: { not: "Unassigned" }, status: "done" },
          select: { owner: true, task: true },
          take: 10,
        })
      : [];

    const drafted = await draftJSON(
      systemPrompt(),
      JSON.stringify({
        task: c.task,
        client: c.client,
        currentOwner: c.owner,
        teamMembers: people.map((p) => p.name),
        history: history.map((h) => ({ owner: h.owner, task: h.task })),
      }),
    );

    const suggestedOwner = drafted?.owner ? String(drafted.owner) : history[0]?.owner ?? null;
    if (!suggestedOwner) {
      skipped++;
      details.push(`${c.task.slice(0, 40)}: no suggestion`);
      continue;
    }
    const rationale = String(drafted?.rationale ?? `${suggestedOwner} has handled similar work${c.client ? ` for ${c.client}` : ""}.`);

    const result = await propose(ctx, {
      actionType: "create_task",
      payload: {
        commitmentId: c.id,
        suggestedOwner,
        task: c.task,
        client: c.client,
        message: `New task assigned to you: ${c.task}${c.client ? ` (${c.client})` : ""}`,
      },
      reason: `"${c.task}" is unassigned. ${rationale}`,
      dedupeKey: `delegate:${c.id}`,
      confidenceScore: drafted?.owner ? 70 : 55,
    });
    result === "proposed" ? proposed++ : skipped++;
    details.push(`${c.task.slice(0, 40)} → ${suggestedOwner}: ${result}`);
  }

  return { proposed, skipped, details };
}

export const taskDelegationAgent: AgentDefinition = {
  id: "task_delegation_agent",
  name: "Task Delegation Agent",
  description: "Suggests the right owner for unassigned commitments and notifies them on approval.",
  icon: "UserPlus",
  example: 'Assign "Send the SOW to Acme" to Rahul (handles Acme deliverables).',
  triggers: [{ type: "event", config: { event: "commitment.unassigned" }, description: "When an unassigned commitment is extracted" }],
  actions: [{ type: "create_task", requiresApproval: true }],
  defaultEnabled: false,
  run,
};

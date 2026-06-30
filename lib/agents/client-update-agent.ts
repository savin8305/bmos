/** Client Update Agent — drafts a weekly client-facing status email per active project. */

import { prisma } from "@/lib/prisma";
import { propose, draftJSON } from "./shared";
import { isOverdue } from "@/lib/dates";
import type { AgentDefinition, AgentRunContext, AgentRunOutcome } from "./types";

function systemPrompt(): string {
  return `You are drafting a weekly project status update email to send to a client. Be professional, concise, and transparent — including about delays (don't hide problems; frame them with a mitigation plan).

Return ONLY a JSON object: { "subject": "...", "body": "..." }`;
}

async function run(ctx: AgentRunContext): Promise<AgentRunOutcome> {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const soon = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

  const projects = await prisma.project.findMany({
    where: { status: { in: ["active", "at-risk", "delayed"] } },
    include: { client: true },
    take: 25,
  });

  let proposed = 0;
  let skipped = 0;
  const details: string[] = [];

  for (const project of projects) {
    const commitments = await prisma.commitment.findMany({
      where: { OR: [{ projectId: project.id }, { project: project.name }] },
    });
    const completed = commitments.filter((c) => c.status === "done" && c.updatedAt >= weekAgo);
    const upcoming = commitments.filter(
      (c) => (c.status === "open" || c.status === "overdue") && c.deadline && c.deadline <= soon,
    );
    const delays = commitments.filter((c) => isOverdue(c.deadline, c.status));

    // Nothing meaningful happened — skip rather than send an empty update.
    if (completed.length === 0 && upcoming.length === 0 && delays.length === 0) {
      skipped++;
      continue;
    }

    const clientName = project.client?.name ?? "the client";
    const drafted = await draftJSON(
      systemPrompt(),
      JSON.stringify({
        project: project.name,
        client: clientName,
        completedThisWeek: completed.map((c) => c.task),
        upcoming: upcoming.map((c) => c.task),
        delays: delays.map((c) => ({ task: c.task, due: c.deadlineRaw })),
      }),
      1536,
    );

    const subject = String(drafted?.subject ?? `${project.name} — weekly update`);
    const body = String(
      drafted?.body ??
        `Hi ${clientName},\n\nHere's this week's update on ${project.name}.\n\nCompleted: ${completed.map((c) => c.task).join("; ") || "—"}\nUpcoming: ${upcoming.map((c) => c.task).join("; ") || "—"}\nDelays: ${delays.map((c) => c.task).join("; ") || "none"}\n\nBest regards.`,
    );

    const result = await propose(ctx, {
      actionType: "send_email",
      payload: { projectId: project.id, clientName, subject, body, channel: "email" },
      reason: `Weekly status for ${project.name}: ${completed.length} done, ${upcoming.length} upcoming, ${delays.length} delayed.`,
      dedupeKey: `client-update:${project.id}`,
      confidenceScore: 65, // client-facing — should almost always require approval
    });
    result === "proposed" ? proposed++ : skipped++;
    details.push(`${project.name}: ${result}`);
  }

  return { proposed, skipped, details };
}

export const clientUpdateAgent: AgentDefinition = {
  id: "client_update_agent",
  name: "Client Update Agent",
  description: "Drafts a transparent weekly status email per active project for you to approve.",
  icon: "Send",
  example: 'Draft a weekly update to Beta Ltd for "Project Phoenix" (2 done, 1 delayed).',
  triggers: [{ type: "schedule", config: { cron: "0 16 * * 5" }, description: "Fridays at 4 PM" }],
  actions: [{ type: "send_email", requiresApproval: true }],
  defaultEnabled: false,
  run,
};

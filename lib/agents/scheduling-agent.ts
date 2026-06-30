/** Scheduling Agent — proposes calendar events for commitments that imply a meeting. */

import { prisma } from "@/lib/prisma";
import { propose, draftJSON } from "./shared";
import type { AgentDefinition, AgentRunContext, AgentRunOutcome } from "./types";

// Cheap pre-filter so we only ask Claude about plausible candidates.
const INTENT = /\b(schedule|set ?up|book|arrange|demo|call|meeting|sync|catch ?up|appointment|kickoff|review meeting)\b/i;

function systemPrompt(business: string): string {
  return `You help ${business} turn a commitment into a calendar event. If the commitment clearly implies a meeting/call, return a JSON object:
{ "isMeeting": true, "title": "...", "suggestedTimes": ["Tue 3pm", "Wed 11am", "Thu 4pm"], "attendees": ["name", ...] }
If it does NOT imply scheduling a meeting, return { "isMeeting": false }.
suggestedTimes are sensible business-hours suggestions (you cannot see the real calendar).`;
}

async function run(ctx: AgentRunContext): Promise<AgentRunOutcome> {
  const since = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
  const candidates = await prisma.commitment.findMany({
    where: { status: { in: ["open", "overdue"] }, createdAt: { gte: since } },
    orderBy: { createdAt: "desc" },
    take: 40,
  });

  let proposed = 0;
  let skipped = 0;
  const details: string[] = [];

  for (const c of candidates.filter((c) => INTENT.test(c.task))) {
    const drafted = await draftJSON(
      systemPrompt(ctx.businessName),
      JSON.stringify({ task: c.task, owner: c.owner, client: c.client, deadline: c.deadlineRaw }),
    );
    // With no API key, fall back to a generic proposal from the heuristic match.
    const isMeeting = drafted ? drafted.isMeeting !== false : true;
    if (!isMeeting) {
      skipped++;
      continue;
    }
    const title = String(drafted?.title ?? c.task).slice(0, 120);
    const suggestedTimes = Array.isArray(drafted?.suggestedTimes) ? drafted!.suggestedTimes : ["Tomorrow 3pm", "Day after 11am"];
    const attendees = Array.isArray(drafted?.attendees) ? drafted!.attendees : [c.owner, c.client].filter(Boolean);

    const result = await propose(ctx, {
      actionType: "create_calendar_event",
      payload: { commitmentId: c.id, title, suggestedTimes, attendees, client: c.client },
      reason: `Commitment "${c.task}" reads like a meeting to schedule${c.client ? ` with ${c.client}` : ""}.`,
      dedupeKey: `schedule:${c.id}`,
      confidenceScore: drafted ? 75 : 55,
    });
    result === "proposed" ? proposed++ : skipped++;
    details.push(`${title}: ${result}`);
  }

  return { proposed, skipped, details };
}

export const schedulingAgent: AgentDefinition = {
  id: "scheduling_agent",
  name: "Scheduling Agent",
  description: "Spots commitments that imply a meeting and proposes a calendar event with time slots.",
  icon: "CalendarClock",
  example: 'Propose a 30-min demo with Beta Ltd — Tue 3pm / Wed 11am.',
  triggers: [{ type: "event", config: { event: "commitment.scheduling_intent" }, description: "When a scheduling-intent commitment is created" }],
  actions: [{ type: "create_calendar_event", requiresApproval: true }],
  defaultEnabled: false,
  run,
};

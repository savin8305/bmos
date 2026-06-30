import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ownsRecord } from "@/lib/tenant";
import { getAnthropic, MODEL, hasApiKey } from "@/lib/anthropic";
import { todayLabel, isOverdue } from "@/lib/dates";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/clients/:id/summary — short AI summary of the client relationship. */
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  if (!hasApiKey()) {
    return NextResponse.json({ summary: null, error: "ANTHROPIC_API_KEY not configured." });
  }
  try {
    const client = await prisma.client.findUnique({ where: { id: params.id } });
    if (!client || !ownsRecord(client)) return NextResponse.json({ error: "Client not found." }, { status: 404 });

    const commitments = await prisma.commitment.findMany({
      where: { clientId: client.id },
      orderBy: { deadline: "asc" },
    });

    if (commitments.length === 0) {
      return NextResponse.json({ summary: "No commitments are linked to this client yet." });
    }

    const snapshot = commitments.map((c) => ({
      owner: c.owner,
      task: c.task,
      project: c.project,
      deadline: c.deadline,
      status: isOverdue(c.deadline, c.status) ? "overdue" : c.status,
      priority: c.priority,
    }));

    const anthropic = getAnthropic();
    const message = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 400,
      system: `You are an AI Chief of Staff. In 2-3 sentences, summarize the state of this client relationship for the founder: how many open commitments, the highest-risk item, and what needs attention. Be specific and concise. Today is ${todayLabel()}.`,
      messages: [
        {
          role: "user",
          content: `Client: ${client.name} (risk score ${client.riskScore}/100, status ${client.status}).\nCommitments: ${JSON.stringify(snapshot)}`,
        },
      ],
    });
    const summary = message.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
    return NextResponse.json({ summary });
  } catch (err) {
    console.error("[clients/:id/summary] failed:", err);
    return NextResponse.json({ summary: null, error: "Could not generate summary." }, { status: 502 });
  }
}

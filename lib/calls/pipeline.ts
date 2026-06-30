import { Prisma } from "@prisma/client";
import { prisma } from "../prisma";
import { cleanByFormat, detectFormat } from "../transcription/cleaner";
import { saveExtractedCommitments } from "../extract";
import { parseDeadline } from "../dates";
import { extractSalesCall } from "./extractor";
import { resolveClientByName } from "./client-matcher";

/**
 * Phase 10 — sales-call processing pipeline.
 *
 * Treats a call as a SOURCE OF COMMITMENTS (like emails/meetings): clean →
 * extract (rep + client commitments + metadata) → save rep commitments through
 * the existing confidence/trust pipeline → update the call, the client's deal
 * timeline, and the rep's profile. Audio transcription (Whisper) is deferred —
 * calls arrive with a transcript via the paste/upload/manual path.
 */

const J = (v: unknown) => v as Prisma.InputJsonValue;

function cleanTranscript(raw: string): string {
  return cleanByFormat(raw, detectFormat(raw));
}

export async function processCall(callId: string): Promise<void> {
  const call = await prisma.salesCall.findUnique({ where: { id: callId } });
  if (!call) throw new Error("Sales call not found.");

  if (!call.transcriptRaw || !call.transcriptRaw.trim()) {
    await prisma.salesCall.update({
      where: { id: callId },
      data: {
        status: "no_recording",
        processingError: call.recordingUrl
          ? "Audio transcription isn't enabled yet — paste a transcript or summary to process this call."
          : null,
      },
    });
    return;
  }

  await prisma.salesCall.update({ where: { id: callId }, data: { status: "extracting" } });

  const cleaned = cleanTranscript(call.transcriptRaw);

  // Resolve the client (by name for the manual path).
  let clientId = call.clientId;
  let clientName = call.clientName;
  if (!clientId && clientName) {
    const r = await resolveClientByName(clientName);
    clientId = r.clientId;
    clientName = r.clientName ?? clientName;
  }

  const extraction = await extractSalesCall({ transcript: cleaned, repName: call.salesRepName, clientName });

  let savedCount = 0;
  let summary: string;
  let sentiment = "neutral";
  let sentimentScore = 0;
  let outcome = "follow_up";
  let keyTopics: unknown = [];
  let objections: unknown = [];
  let clientCommitments: unknown = [];
  let followUpDate: Date | null = null;

  if (extraction) {
    const res = await saveExtractedCommitments(extraction.commitments, {
      sourceType: "sales_call",
      sourceRef: callId,
      sourceTextFallback: cleaned,
    });
    savedCount = res.saved;
    const ids = res.commitments.map((c) => c.id);
    if (ids.length) {
      await prisma.commitment.updateMany({
        where: { id: { in: ids } },
        data: { salesCallId: callId, ...(clientId ? { clientId } : {}), ...(clientName ? { client: clientName } : {}) },
      });
    }
    summary = extraction.metadata.summary || fallbackSummary(clientName, savedCount);
    sentiment = extraction.metadata.sentiment;
    sentimentScore = extraction.metadata.sentimentScore;
    outcome = extraction.metadata.outcome;
    keyTopics = extraction.metadata.keyTopics;
    objections = extraction.metadata.objections;
    clientCommitments = extraction.clientCommitments;
    followUpDate = parseDeadline(extraction.metadata.nextFollowUpDate);
  } else {
    summary = fallbackSummary(clientName, 0, true);
  }

  await prisma.salesCall.update({
    where: { id: callId },
    data: {
      clientId,
      clientName,
      status: "processed",
      summary,
      sentiment,
      sentimentScore,
      outcome,
      keyTopics: J(keyTopics),
      objections: J(objections),
      clientCommitments: J(clientCommitments),
      followUpDate,
      processedAt: new Date(),
    },
  });

  if (clientId) {
    await updateDealTimeline(clientId, {
      date: call.startedAt ?? call.createdAt,
      summary,
      sentiment,
      sentimentScore,
      outcome,
      commitmentCount: savedCount,
    });
  }
  if (call.salesRepName) {
    await updateRepProfile(call.salesRepName, { duration: call.duration ?? 0, sentimentScore });
  }
}

function fallbackSummary(client: string | null, count: number, noLLM = false): string {
  if (noLLM) {
    return `Call logged${client ? ` with ${client}` : ""}. Transcript saved — connect an AI provider to auto-extract commitments, sentiment, and objections.`;
  }
  return `Call${client ? ` with ${client}` : ""} processed — ${count} commitment${count === 1 ? "" : "s"} captured.`;
}

interface TimelineEvent {
  date: Date;
  summary: string;
  sentiment: string;
  sentimentScore: number;
  outcome: string;
  commitmentCount: number;
}

async function updateDealTimeline(clientId: string, ev: TimelineEvent): Promise<void> {
  const existing = await prisma.dealTimeline.findUnique({ where: { clientId } });
  const events = Array.isArray(existing?.events) ? (existing!.events as unknown[]) : [];
  events.unshift({
    type: "call",
    date: ev.date.toISOString(),
    summary: ev.summary,
    sentiment: ev.sentiment,
    commitments: ev.commitmentCount,
  });
  const journey = Array.isArray(existing?.sentimentJourney) ? (existing!.sentimentJourney as unknown[]) : [];
  journey.push({ date: ev.date.toISOString(), sentiment: ev.sentiment, score: ev.sentimentScore });

  const overdue = await prisma.commitment.count({
    where: { clientId, status: { in: ["open", "overdue"] }, deadline: { lt: new Date() } },
  });

  let risk = 0;
  if (ev.outcome === "lost") risk = 100;
  else if (ev.outcome === "not_interested") risk = 80;
  if (ev.sentimentScore < 0) risk += Math.min(40, Math.round(-ev.sentimentScore / 2));
  risk += overdue * 15;
  risk = Math.max(0, Math.min(100, risk));

  const dealStatus =
    ev.outcome === "won" ? "won" : ev.outcome === "lost" ? "lost" : risk >= 60 ? "at_risk" : "active";

  await prisma.dealTimeline.upsert({
    where: { clientId },
    create: {
      clientId,
      events: J(events.slice(0, 100)),
      sentimentJourney: J(journey.slice(-50)),
      lastContact: ev.date,
      daysSinceContact: 0,
      riskScore: risk,
      dealStatus,
    },
    update: {
      events: J(events.slice(0, 100)),
      sentimentJourney: J(journey.slice(-50)),
      lastContact: ev.date,
      daysSinceContact: 0,
      riskScore: risk,
      dealStatus,
    },
  });
}

async function updateRepProfile(repName: string, ev: { duration: number; sentimentScore: number }): Promise<void> {
  const person = await prisma.person.findFirst({
    where: { name: { equals: repName, mode: "insensitive" } },
    select: { id: true },
  });
  if (!person) return; // rep must exist as a Person to hold a profile

  const repCommitments = await prisma.commitment.findMany({
    where: { owner: { equals: repName, mode: "insensitive" }, sourceType: "sales_call" },
    select: { status: true },
  });
  const made = repCommitments.length;
  const fulfilled = repCommitments.filter((c) => c.status === "done").length;
  const missRate = made ? Math.round(((made - fulfilled) / made) * 100) / 100 : 0;

  const existing = await prisma.salesRepProfile.findUnique({ where: { personId: person.id } });
  const totalCalls = (existing?.totalCalls ?? 0) + 1;
  const totalDur = (existing?.totalCallDuration ?? 0) + ev.duration;
  const trend = [...(Array.isArray(existing?.sentimentTrend) ? (existing!.sentimentTrend as number[]) : []), ev.sentimentScore].slice(-20);

  await prisma.salesRepProfile.upsert({
    where: { personId: person.id },
    create: {
      personId: person.id,
      totalCalls: 1,
      totalCallDuration: ev.duration,
      avgCallDuration: ev.duration,
      commitmentsMade: made,
      commitmentsFulfilled: fulfilled,
      commitmentMissRate: missRate,
      sentimentTrend: J(trend),
      lastAnalyzed: new Date(),
    },
    update: {
      totalCalls,
      totalCallDuration: totalDur,
      avgCallDuration: totalCalls ? Math.round(totalDur / totalCalls) : 0,
      commitmentsMade: made,
      commitmentsFulfilled: fulfilled,
      commitmentMissRate: missRate,
      sentimentTrend: J(trend),
      lastAnalyzed: new Date(),
    },
  });
}

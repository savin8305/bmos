import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hasApiKey } from "@/lib/anthropic";
import { todayRange, weekRange } from "@/lib/dates";
import { extractCommitments, saveExtractedCommitments } from "@/lib/extract";
import { extractAndSaveIndustryRecords } from "@/lib/industry-extraction";
import type { SourceType } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SYSTEM_PROMPT = `You are a business accountability AI. Extract every commitment, promise, task, and action item from the provided business text. A commitment is any statement where someone agrees to do something.

Return ONLY a valid JSON array with this exact structure:
[
  {
    "owner": "person's name or 'Unassigned'",
    "task": "what they committed to do",
    "client": "client name or null",
    "project": "project name or null",
    "deadlineRaw": "deadline as written in text or null",
    "priority": "high | medium | low",
    "confidence": "high | medium | low",
    "sourceQuote": "the exact sentence the commitment was extracted from"
  }
]

Guidelines:
- "priority" is high if urgent language is used (ASAP, urgent, critical, by EOD) or the deadline is very near; low if vague or non-urgent.
- "confidence" is how sure you are this is a real, actionable commitment.
- Keep "task" concise but specific (include what and for whom).
- "sourceQuote" must be copied verbatim from the input.
If no commitments are found, return [].
Do not include any text before or after the JSON array.`;

export async function POST(req: NextRequest) {
  let body: { text?: string; sourceType?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const text = (body.text ?? "").trim();
  const sourceType = ((body.sourceType ?? "manual").trim() || "manual") as SourceType;

  if (!text) {
    return NextResponse.json({ error: "Please provide some text to analyze." }, { status: 400 });
  }
  if (!hasApiKey()) {
    return NextResponse.json(
      {
        error:
          "ANTHROPIC_API_KEY is not configured. Add it to .env.local and restart the dev server.",
      },
      { status: 503 },
    );
  }

  // 1. Extract structured commitments (shared helper: LLM call + parse + normalize).
  let extracted;
  try {
    extracted = await extractCommitments({ system: SYSTEM_PROMPT, text });
  } catch (err) {
    console.error("[extract] AI extraction failed:", err);
    return NextResponse.json(
      { error: "The AI request failed or returned an unexpected format. Please try again." },
      { status: 502 },
    );
  }

  // 2. Persist: an IngestLog row + scored Commitments (each with an AIOutput).
  try {
    const ingestLog = await prisma.ingestLog.create({
      data: { rawText: text, sourceType, processed: true, count: extracted.length },
    });

    const { saved, skipped, commitments } = await saveExtractedCommitments(extracted, {
      sourceType,
      sourceTextFallback: text,
      sourceRef: ingestLog.id,
    });

    // Industry-aware second pass (no-op unless a module is selected).
    await extractAndSaveIndustryRecords({ text, sourceType }).catch(() => undefined);

    return NextResponse.json({
      count: saved,
      found: extracted.length,
      skipped,
      commitments,
      ingestLogId: ingestLog.id,
    });
  } catch (err) {
    console.error("[extract] DB write failed:", err);
    return NextResponse.json(
      { error: "Extraction succeeded but saving to the database failed." },
      { status: 500 },
    );
  }
}

/** GET /api/extract — ingestion stats (commitments created today / this week). */
export async function GET() {
  try {
    const today = todayRange();
    const week = weekRange();
    const [todayCount, weekCount, total] = await Promise.all([
      prisma.commitment.count({ where: { createdAt: { gte: today.start, lte: today.end } } }),
      prisma.commitment.count({ where: { createdAt: { gte: week.start, lte: week.end } } }),
      prisma.commitment.count(),
    ]);
    return NextResponse.json({ today: todayCount, week: weekCount, total });
  } catch (err) {
    console.error("[extract] stats failed:", err);
    return NextResponse.json({ error: "Could not load stats." }, { status: 500 });
  }
}

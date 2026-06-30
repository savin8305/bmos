import { NextRequest, NextResponse } from "next/server";
import { hasApiKey } from "@/lib/anthropic";
import { parseWhatsAppExport, chunkMessages, formatTranscript } from "@/lib/whatsapp-parser";
import { extractCommitments, saveExtractedCommitments } from "@/lib/extract";
import { extractAndSaveIndustryRecords } from "@/lib/industry-extraction";
import { WHATSAPP_SYSTEM } from "@/lib/prompts";
import type { ExtractedCommitment } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const MAX_BYTES = 10 * 1024 * 1024; // 10MB

/**
 * POST /api/integrations/whatsapp/upload
 * multipart/form-data with a `file` field (.txt WhatsApp export).
 * Parses the chat, extracts commitments per ~30-message window, dedupes, saves.
 */
export async function POST(req: NextRequest) {
  if (!hasApiKey()) {
    return NextResponse.json(
      { error: "ANTHROPIC_API_KEY is not configured. Add it to .env.local." },
      { status: 503 },
    );
  }

  let file: File | null = null;
  try {
    const form = await req.formData();
    file = form.get("file") as File | null;
  } catch {
    return NextResponse.json({ error: "Expected multipart form data." }, { status: 400 });
  }

  if (!file) return NextResponse.json({ error: "No file uploaded." }, { status: 400 });
  if (!file.name.toLowerCase().endsWith(".txt")) {
    return NextResponse.json({ error: "Please upload a .txt WhatsApp export." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "File too large (max 10MB)." }, { status: 400 });
  }

  const text = await file.text();
  const parsed = parseWhatsAppExport(text);

  if (parsed.messages.length === 0) {
    return NextResponse.json(
      { error: "No readable messages found. Make sure this is a WhatsApp chat export (.txt)." },
      { status: 422 },
    );
  }

  // Extract per window (sequential to respect rate limits).
  const chunks = chunkMessages(parsed.messages, 30, 5);
  const all: ExtractedCommitment[] = [];
  for (const chunk of chunks) {
    try {
      const found = await extractCommitments({
        system: WHATSAPP_SYSTEM,
        text: formatTranscript(chunk),
      });
      all.push(...found);
    } catch (err) {
      console.error("[whatsapp/upload] chunk failed:", err);
      // keep going with the other chunks
    }
  }

  const { saved, skipped, commitments } = await saveExtractedCommitments(all, {
    sourceType: "whatsapp",
  });

  // Industry-aware pass over the full transcript (no-op unless a module is set).
  await extractAndSaveIndustryRecords({
    text: formatTranscript(parsed.messages),
    sourceType: "whatsapp",
  }).catch(() => undefined);

  return NextResponse.json({
    parsed: parsed.messages.length,
    participants: parsed.participants,
    format: parsed.format,
    found: all.length,
    saved,
    skipped,
    commitments,
  });
}

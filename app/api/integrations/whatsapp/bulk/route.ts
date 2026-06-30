import { NextRequest, NextResponse } from "next/server";
import { hasApiKey } from "@/lib/anthropic";
import { parseWhatsAppExport, chunkMessages, formatTranscript } from "@/lib/whatsapp-parser";
import { extractCommitments, saveExtractedCommitments } from "@/lib/extract";
import { WHATSAPP_SYSTEM } from "@/lib/prompts";
import type { ExtractedCommitment } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const MAX_FILES = 10;
const MAX_BYTES = 10 * 1024 * 1024;

/**
 * POST /api/integrations/whatsapp/bulk
 * multipart/form-data with up to 10 `files`. Processes them sequentially and
 * streams progress via Server-Sent Events so the UI can show live status.
 */
export async function POST(req: NextRequest) {
  if (!hasApiKey()) {
    return NextResponse.json(
      { error: "ANTHROPIC_API_KEY is not configured. Add it to .env.local." },
      { status: 503 },
    );
  }

  let files: File[] = [];
  try {
    const form = await req.formData();
    files = form.getAll("files").filter((f): f is File => f instanceof File);
  } catch {
    return NextResponse.json({ error: "Expected multipart form data." }, { status: 400 });
  }

  if (files.length === 0) return NextResponse.json({ error: "No files uploaded." }, { status: 400 });
  if (files.length > MAX_FILES) {
    return NextResponse.json({ error: `Too many files (max ${MAX_FILES}).` }, { status: 400 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: Record<string, unknown>) =>
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));

      let totalFound = 0;
      let totalSaved = 0;
      let totalSkipped = 0;

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        send({ type: "file-start", index: i, total: files.length, name: file.name });

        if (!file.name.toLowerCase().endsWith(".txt") || file.size > MAX_BYTES) {
          send({ type: "file-error", index: i, name: file.name, error: "Invalid file (must be .txt, <10MB)." });
          continue;
        }

        try {
          const text = await file.text();
          const parsed = parseWhatsAppExport(text);
          const chunks = chunkMessages(parsed.messages, 30, 5);

          const all: ExtractedCommitment[] = [];
          for (let c = 0; c < chunks.length; c++) {
            try {
              const found = await extractCommitments({
                system: WHATSAPP_SYSTEM,
                text: formatTranscript(chunks[c]),
              });
              all.push(...found);
            } catch (err) {
              console.error("[whatsapp/bulk] chunk failed:", err);
            }
            send({
              type: "progress",
              index: i,
              name: file.name,
              chunk: c + 1,
              chunks: chunks.length,
              foundSoFar: totalFound + all.length,
            });
          }

          const { saved, skipped, commitments } = await saveExtractedCommitments(all, {
            sourceType: "whatsapp",
          });
          totalFound += all.length;
          totalSaved += saved;
          totalSkipped += skipped;
          send({
            type: "file-done",
            index: i,
            name: file.name,
            parsed: parsed.messages.length,
            found: all.length,
            saved,
            skipped,
            commitments,
          });
        } catch (err) {
          console.error("[whatsapp/bulk] file failed:", err);
          send({ type: "file-error", index: i, name: file.name, error: "Processing failed." });
        }
      }

      send({ type: "done", totalFound, totalSaved, totalSkipped });
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

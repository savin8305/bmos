import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAnthropic, MODEL, hasApiKey } from "@/lib/anthropic";
import { todayLabel } from "@/lib/dates";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/ask — Founder Ask.
 * Loads the full commitments database, sends it to Claude with the founder's
 * question, and streams the answer back as plain text.
 */
export async function POST(req: NextRequest) {
  let body: { question?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const question = (body.question ?? "").trim();
  if (!question) {
    return NextResponse.json({ error: "Please enter a question." }, { status: 400 });
  }
  if (!hasApiKey()) {
    return NextResponse.json(
      { error: "ANTHROPIC_API_KEY is not configured. Add it to .env.local." },
      { status: 503 },
    );
  }

  const commitments = await prisma.commitment.findMany({
    orderBy: [{ deadline: "asc" }],
  });

  const system = `You are the AI Chief of Staff for a business founder. You have access to the company's complete commitment and accountability database. Answer the founder's questions directly, accurately, and concisely. Always be specific — name names, cite deadlines, give counts. If something is overdue, say so clearly. If you don't find relevant data, say "I don't see any data about that."

Format answers in clean Markdown (use bold for names, bullet lists for multiple items). Keep it tight — a founder is scanning quickly.

Current date: ${todayLabel()}.

Here is the complete commitments database in JSON:
${JSON.stringify(commitments)}`;

  try {
    const anthropic = getAnthropic();
    const mstream = anthropic.messages.stream({
      model: MODEL,
      max_tokens: 2048,
      system,
      messages: [{ role: "user", content: question }],
    });

    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          for await (const event of mstream) {
            if (
              event.type === "content_block_delta" &&
              event.delta?.type === "text_delta" &&
              event.delta.text
            ) {
              controller.enqueue(encoder.encode(event.delta.text));
            }
          }
        } catch (err) {
          console.error("[ask] stream error:", err);
          controller.enqueue(encoder.encode("\n\n_(The response was interrupted. Please try again.)_"));
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (err) {
    console.error("[ask] failed:", err);
    return NextResponse.json({ error: "The AI request failed." }, { status: 502 });
  }
}

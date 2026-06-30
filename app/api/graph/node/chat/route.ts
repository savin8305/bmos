import { NextResponse } from "next/server";
import { getAnthropic, MODEL, hasApiKey } from "@/lib/anthropic";
import { todayLabel } from "@/lib/dates";
import { getNodeChatContext, type NodeRef, type NodeType } from "@/lib/node-intelligence";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TYPES: NodeType[] = ["person", "client", "project"];

interface ChatBody extends Partial<NodeRef> {
  question?: string;
  history?: { role: "user" | "assistant"; content: string }[];
}

/**
 * POST /api/graph/node/chat — grounded chat about ONE graph node.
 * Streams a plain-text answer that uses only that node's context.
 */
export async function POST(req: Request) {
  let body: ChatBody;
  try {
    body = (await req.json()) as ChatBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const question = (body.question ?? "").trim();
  if (!body.type || !TYPES.includes(body.type) || !body.entityId) {
    return NextResponse.json({ error: "type and entityId are required." }, { status: 400 });
  }
  if (!question) {
    return NextResponse.json({ error: "Please enter a question." }, { status: 400 });
  }
  if (!hasApiKey()) {
    return NextResponse.json(
      { error: "No AI provider configured. Add a key to .env.local to chat with nodes." },
      { status: 503 },
    );
  }

  const ref: NodeRef = { type: body.type, entityId: body.entityId, label: body.label || "this node" };

  let context: string;
  try {
    context = await getNodeChatContext(ref);
  } catch (err) {
    console.error("[graph/node/chat] context failed:", err);
    return NextResponse.json({ error: "Could not load node context." }, { status: 500 });
  }

  const system = `You are the AI Chief of Staff, answering questions about a single ${ref.type}: "${ref.label}". Answer ONLY from the context below — it is everything the business knows about this ${ref.type}. Be specific: cite owners, tasks, deadlines, amounts, and counts. If the context doesn't contain the answer, say so plainly and suggest what would help. Keep it tight and scannable (Markdown, bold names, short bullets). Today is ${todayLabel()}.

CONTEXT FOR ${ref.label.toUpperCase()}:
${context}`;

  const history = Array.isArray(body.history) ? body.history.slice(-6) : [];
  const messages = [...history, { role: "user" as const, content: question }];

  try {
    const anthropic = getAnthropic();
    const mstream = anthropic.messages.stream({ model: MODEL, max_tokens: 1500, system, messages });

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
          console.error("[graph/node/chat] stream error:", err);
          controller.enqueue(encoder.encode("\n\n_(Response interrupted. Please try again.)_"));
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
    console.error("[graph/node/chat] failed:", err);
    return NextResponse.json({ error: "The AI request failed." }, { status: 502 });
  }
}

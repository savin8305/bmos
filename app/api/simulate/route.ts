import { NextRequest, NextResponse } from "next/server";
import { hasApiKey, llmHelpMessage } from "@/lib/anthropic";
import { runSimulation } from "@/lib/simulator";
import { EMPTY_VARIABLES, type CustomizationVariables } from "@/lib/simulator-types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// A full digital twin is a large generation — give it room.
export const maxDuration = 120;

/**
 * POST /api/simulate — Idea Simulator / Digital Twin Engine.
 * Body: { content: string, variables?: Partial<CustomizationVariables> }
 * Returns: { twin: DigitalTwin }
 *
 * Stateless on purpose: this route does not read or write the commitments
 * database, so it can never disturb the rest of the app.
 */
export async function POST(req: NextRequest) {
  let body: { content?: string; variables?: Partial<CustomizationVariables> };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const content = (body.content ?? "").trim();
  if (!content) {
    return NextResponse.json(
      { error: "Please paste or upload some content to simulate." },
      { status: 400 },
    );
  }
  if (content.length < 40) {
    return NextResponse.json(
      { error: "That's a bit short to build a digital twin from. Add more detail about the idea." },
      { status: 400 },
    );
  }
  if (!hasApiKey()) {
    return NextResponse.json({ error: llmHelpMessage() }, { status: 503 });
  }

  // Merge any provided overrides onto the empty defaults.
  const variables: CustomizationVariables = { ...EMPTY_VARIABLES, ...(body.variables ?? {}) };

  try {
    const twin = await runSimulation(content, variables);
    return NextResponse.json({ twin });
  } catch (err) {
    console.error("[simulate] failed:", err);
    const raw = err instanceof Error ? err.message : "";
    const status = (err as { status?: number })?.status;

    let message = "The simulation request failed. Check your provider key and try again.";
    if (/did not return/.test(raw)) {
      message = raw;
    } else if (status === 413 || /too large|context length|maximum context/i.test(raw)) {
      message =
        "Your provider rejected the request as too large. Paste a shorter idea, or switch to a provider with a bigger free limit (e.g. set LLM_PROVIDER=gemini).";
    } else if (status === 429 || /rate limit|tokens per minute|quota/i.test(raw)) {
      message =
        "Your provider's rate/usage limit was hit. Wait a minute and retry, switch models (e.g. LLM_MODEL=openai/gpt-oss-120b), or try LLM_PROVIDER=gemini for a larger free tier.";
    } else if (status === 401 || status === 403 || /api key|unauthorized|invalid/i.test(raw)) {
      message = "Your provider rejected the API key. Double-check LLM_API_KEY (and LLM_PROVIDER).";
    }
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

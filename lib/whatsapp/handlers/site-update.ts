/**
 * Phase 5 — Construction site-update capture from WhatsApp.
 *
 * A supervisor sends a photo + caption like:
 *   "Foundation work complete at Site B, 40% done, slight delay due to rain"
 * We detect the construction module, extract the structured update, save it, and
 * return a confirmation reply.
 *
 * NOTE: the codebase has no inbound WhatsApp webhook yet, so this handler is
 * invoked via POST /api/integrations/whatsapp/site-update (and is ready to wire
 * into a real webhook later).
 */

import { getAnthropic, MODEL, hasApiKey } from "@/lib/anthropic";
import { getIndustryModule } from "@/lib/industry";
import { createSiteUpdate } from "@/lib/industry-data";
import type { SiteUpdateView } from "@/lib/types";

export interface SiteUpdateResult {
  saved: boolean;
  reply: string;
  update?: SiteUpdateView;
}

function fallbackParse(message: string): { projectName: string | null; workDone: string; progressPct: number | null; weatherImpact: string | null } {
  const pct = message.match(/(\d{1,3})\s*%/);
  const at = message.match(/\bat\s+([A-Z0-9][\w\s-]{1,40}?)(?:[,.]|$)/i);
  const weather = /\b(rain|storm|flood|heat|snow|wind|weather)\b/i.exec(message)?.[0] ?? null;
  return {
    projectName: at ? at[1].trim() : null,
    workDone: message.slice(0, 200),
    progressPct: pct ? Math.min(100, Number(pct[1])) : null,
    weatherImpact: weather ? `${weather} delay` : null,
  };
}

async function aiParse(message: string) {
  if (!hasApiKey()) return null;
  try {
    const llm = getAnthropic();
    const msg = await llm.messages.create({
      model: MODEL,
      max_tokens: 500,
      system: `Extract a construction SITE UPDATE from a WhatsApp message. Return ONLY JSON: { "projectName": "site/project name or null", "workDone": "what was done", "progressPct": number|null, "issues": "or null", "weatherImpact": "or null" }`,
      messages: [{ role: "user", content: message }],
    });
    const raw = msg.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    const s = raw.indexOf("{");
    const e = raw.lastIndexOf("}");
    return s !== -1 && e !== -1 ? (JSON.parse(raw.slice(s, e + 1)) as Record<string, unknown>) : null;
  } catch (err) {
    console.error("[site-update] ai parse failed:", err);
    return null;
  }
}

export async function handleSiteUpdate(input: { message: string; photos?: string[] }): Promise<SiteUpdateResult> {
  const module = await getIndustryModule();
  if (module !== "construction") {
    return { saved: false, reply: "Site updates are only enabled for construction businesses." };
  }
  const message = (input.message ?? "").trim();
  if (!message) return { saved: false, reply: "Please include a short description of the site update." };

  const ai = await aiParse(message);
  const fb = fallbackParse(message);
  const projectName = (ai?.projectName ? String(ai.projectName) : null) ?? fb.projectName;
  const workDone = (ai?.workDone ? String(ai.workDone) : null) ?? fb.workDone;
  const progressPct = ai?.progressPct != null ? Number(ai.progressPct) : fb.progressPct;
  const weatherImpact = (ai?.weatherImpact ? String(ai.weatherImpact) : null) ?? fb.weatherImpact;
  const issues = ai?.issues ? String(ai.issues) : null;

  if (!projectName) {
    return { saved: false, reply: "Couldn't tell which site this is for. Please mention the site/project name." };
  }

  const update = await createSiteUpdate({
    projectName,
    workDone,
    progressPct,
    weatherImpact,
    issues,
    photos: input.photos ?? [],
    reportedBy: "Site supervisor (WhatsApp)",
    source: "whatsapp",
  });

  const reply = `✅ Recorded: ${update.projectName} — ${workDone}${
    progressPct != null ? ` (${progressPct}% complete)` : ""
  }.${weatherImpact ? ` Noted the ${weatherImpact}.` : ""}`;
  return { saved: true, reply, update };
}

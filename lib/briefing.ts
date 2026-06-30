import { prisma } from "./prisma";
import { getAnthropic, MODEL, hasApiKey } from "./anthropic";
import { todayLabel, isOverdue, isDueToday } from "./dates";
import { getIndustryModule } from "./industry";
import { listMaterialOrders, listDeliveryTrips, listVehicles, listConstructionDashboard } from "./industry-data";

export interface Briefing {
  date: string;
  briefing: string;
  hasData: boolean;
}

/** Deterministic fallback briefing (used when no API key is configured). */
function fallbackBriefing(commitments: Awaited<ReturnType<typeof prisma.commitment.findMany>>, date: string): string {
  const overdue = commitments.filter((c) => isOverdue(c.deadline, c.status));
  const today = commitments.filter(
    (c) => c.status !== "done" && c.status !== "cancelled" && isDueToday(c.deadline),
  );
  const line = (c: { owner: string; task: string }) => `- **${c.owner}**: ${c.task}`;
  return [
    `Good morning. Here's your business snapshot for ${date}:`,
    ``,
    `🔴 **URGENT** (${overdue.length} items)`,
    overdue.length ? overdue.map(line).join("\n") : "- Nothing overdue. 🎉",
    ``,
    `📅 **DUE TODAY** (${today.length} items)`,
    today.length ? today.map(line).join("\n") : "- Nothing due today.",
  ].join("\n");
}

/** Append a "pending review" footnote when low-confidence items are held back. */
function reviewNote(count: number): string {
  if (count <= 0) return "";
  return `\n\n🔎 _${count} item${count === 1 ? "" : "s"} pending review — see the Review Queue._`;
}

/** Industry-specific briefing section (empty unless a module is selected). */
async function industrySection(): Promise<string> {
  const module = await getIndustryModule();
  if (!module) return "";
  try {
    if (module === "manufacturing") {
      const orders = await listMaterialOrders();
      const delayed = orders.filter((o) => o.effectiveStatus === "delayed");
      const lines = delayed.length
        ? delayed
            .slice(0, 8)
            .map((o) => `- ${o.itemName} from ${o.vendor}${o.projectName ? ` → ${o.projectName}` : ""} (overdue)`)
        : ["- No delayed material orders. 📦"];
      return `\n\n📦 **MATERIAL & SUPPLY CHAIN** (${delayed.length} delayed)\n${lines.join("\n")}`;
    }
    if (module === "logistics") {
      const [trips, vehicles] = await Promise.all([listDeliveryTrips(), listVehicles()]);
      const today = trips.filter((t) => isDueToday(t.scheduledDate));
      const delayed = trips.filter((t) => t.effectiveStatus === "delayed");
      const maint = vehicles.filter((v) => v.status === "maintenance");
      return `\n\n🚚 **FLEET & DELIVERIES**\n- ${today.length} delivery${today.length === 1 ? "" : "ies"} scheduled today\n- ${delayed.length} delayed\n- ${maint.length} vehicle${maint.length === 1 ? "" : "s"} in maintenance`;
    }
    // construction
    const { projects } = await listConstructionDashboard();
    const withProgress = projects.filter((p) => p.progressPct != null);
    const issues = projects.filter((p) => p.recentIssue || p.weatherImpact);
    const lines = withProgress.length
      ? withProgress.slice(0, 8).map((p) => `- ${p.name}: ${Math.round(p.progressPct as number)}% complete`)
      : ["- No site progress recorded yet."];
    const weather = issues.length ? `\n- ⚠️ ${issues.length} project(s) with recent issues/weather delays` : "";
    return `\n\n🏗️ **SITE PROGRESS**\n${lines.join("\n")}${weather}`;
  } catch (err) {
    console.error("[briefing] industry section failed:", err);
    return "";
  }
}

/** Generate the founder's morning briefing (AI when available, deterministic otherwise). */
export async function generateBriefing(): Promise<Briefing> {
  const date = todayLabel();
  const all = await prisma.commitment.findMany({ orderBy: { deadline: "asc" } });

  if (all.length === 0) {
    return {
      date,
      hasData: false,
      briefing: `Good morning. Here's your business snapshot for ${date}:\n\nThere are no commitments tracked yet. Head to **Ingest** to extract some.`,
    };
  }

  // Trust Layer: exclude low-confidence (<50) items that haven't been human-reviewed.
  // Once confirmed/corrected, `needsReview` flips false and the item reappears.
  const commitments = all.filter(
    (c) => !(c.confidenceScore != null && c.confidenceScore < 50 && c.needsReview),
  );
  const pendingReview = all.filter((c) => c.needsReview).length;
  const note = reviewNote(pendingReview);
  const industry = await industrySection();
  const extra = industry + note;

  if (!hasApiKey()) {
    return { date, hasData: true, briefing: fallbackBriefing(commitments, date) + extra };
  }

  const system = `You are the AI Chief of Staff for a business founder. Generate a concise morning briefing from the company's commitment database.

Current date: ${date}.

Use EXACTLY this Markdown format (always include 🔴 URGENT and 📅 DUE TODAY even if 0):

Good morning. Here's your business snapshot for ${date}:

🔴 **URGENT** (N items)
- overdue commitments: owner, task, days overdue.

📅 **DUE TODAY** (N items)
- commitments due today.

⚠️ **THIS WEEK** (N items)
- due in the next 7 days (excluding today/overdue).

✅ **COMPLETED RECENTLY**
- marked done in the last 48 hours.

💡 **ATTENTION NEEDED**
- patterns worth flagging, or "Nothing unusual — keep the momentum."

Be specific: name names, cite deadlines, give counts. One line per bullet. A commitment is open unless its status is done or cancelled.

Commitments database (JSON):
${JSON.stringify(commitments)}`;

  const anthropic = getAnthropic();
  const message = await anthropic.messages.create({
    model: MODEL,
    max_tokens: 2048,
    system,
    messages: [{ role: "user", content: "Generate my morning briefing." }],
  });
  const briefing = message.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
  return { date, hasData: true, briefing: briefing + extra };
}

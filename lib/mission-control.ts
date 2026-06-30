import { prisma } from "./prisma";
import { getPredictionData } from "./predictions";
import { getRelationshipData } from "./relationships";
import { getStrategicAlignment } from "./alignment";
import { getCashflowData } from "./cashflow";
import { evaluatePlaybooks } from "./playbooks";

/**
 * Phase 15 — Mission Control (single-tenant, computed live).
 *
 * The capstone: one executive pane that fuses every intelligence module
 * (predictions, relationships, alignment, cashflow, playbooks) into a single OS
 * health score, a module status board, data-coverage self-diagnostics, and a
 * severity-ranked feed of what needs attention. Each sub-engine is called
 * defensively so one failure never blanks the whole view. No new tables.
 */

export type ModuleStatus = "active" | "attention" | "empty";
export type Severity = "critical" | "high" | "medium" | "info";

export interface ModuleCard {
  key: string;
  name: string;
  link: string;
  status: ModuleStatus;
  headline: string;
}

export interface MissionInsight {
  id: string;
  severity: Severity;
  source: string;
  text: string;
  link: string;
}

export interface CoverageItem {
  label: string;
  count: number;
  link: string;
}

export interface MissionControlData {
  generatedAt: string;
  osHealth: number; // 0-100
  osLabel: "Thriving" | "Steady" | "Strained" | "Critical";
  headline: string;
  modules: ModuleCard[];
  coverage: CoverageItem[];
  gaps: string[];
  insights: MissionInsight[];
  pillars: { label: string; value: number }[];
}

const SEVERITY_RANK: Record<Severity, number> = { critical: 0, high: 1, medium: 2, info: 3 };

function osLabelOf(score: number): MissionControlData["osLabel"] {
  if (score >= 75) return "Thriving";
  if (score >= 55) return "Steady";
  if (score >= 35) return "Strained";
  return "Critical";
}

export async function getMissionControl(): Promise<MissionControlData> {
  const [
    predRes,
    relRes,
    alignRes,
    cashRes,
    playRes,
    commitmentCount,
    clientCount,
    projectCount,
    invoiceCount,
    meetingCount,
    integrationCount,
  ] = await Promise.all([
    getPredictionData().catch((e) => {
      console.error("[mission-control] predictions failed:", e);
      return null;
    }),
    getRelationshipData().catch((e) => {
      console.error("[mission-control] relationships failed:", e);
      return null;
    }),
    getStrategicAlignment().catch((e) => {
      console.error("[mission-control] alignment failed:", e);
      return null;
    }),
    getCashflowData().catch((e) => {
      console.error("[mission-control] cashflow failed:", e);
      return null;
    }),
    evaluatePlaybooks().catch((e) => {
      console.error("[mission-control] playbooks failed:", e);
      return null;
    }),
    prisma.commitment.count(),
    prisma.client.count(),
    prisma.project.count(),
    prisma.invoice.count(),
    prisma.meeting.count(),
    prisma.integration.count({ where: { active: true } }),
  ]);

  // --- OS health: blend the strongest signals we have -------------------------
  const pillars: { label: string; value: number }[] = [];
  if (predRes) pillars.push({ label: "Operational health", value: predRes.health.score });
  if (relRes && relRes.totalAccounts > 0)
    pillars.push({ label: "Relationship warmth", value: relRes.overallWarmth });
  if (alignRes && alignRes.totalObjectives > 0)
    pillars.push({ label: "Strategic progress", value: alignRes.avgProgress });

  const osHealth = pillars.length
    ? Math.round(pillars.reduce((s, p) => s + p.value, 0) / pillars.length)
    : 50;
  const osLabel = osLabelOf(osHealth);

  // --- module status board ----------------------------------------------------
  const modules: ModuleCard[] = [
    {
      key: "commitments",
      name: "Commitments",
      link: "/dashboard",
      status: commitmentCount > 0 ? "active" : "empty",
      headline: commitmentCount > 0 ? `${commitmentCount} tracked` : "Nothing tracked yet",
    },
    {
      key: "predictions",
      name: "Predictions",
      link: "/predictions",
      status: predRes ? (predRes.warnings.length > 0 ? "attention" : "active") : "empty",
      headline: predRes
        ? `Health ${predRes.health.score} · ${predRes.warnings.length} warning${predRes.warnings.length === 1 ? "" : "s"}`
        : "Unavailable",
    },
    {
      key: "relationships",
      name: "Relationships",
      link: "/relationships",
      status: !relRes || relRes.totalAccounts === 0 ? "empty" : relRes.cold > 0 ? "attention" : "active",
      headline:
        relRes && relRes.totalAccounts > 0
          ? `Warmth ${relRes.overallWarmth} · ${relRes.cold} cold`
          : "No accounts yet",
    },
    {
      key: "alignment",
      name: "Alignment",
      link: "/alignment",
      status:
        !alignRes || alignRes.totalObjectives === 0
          ? "empty"
          : alignRes.atRisk > 0
            ? "attention"
            : "active",
      headline:
        alignRes && alignRes.totalObjectives > 0
          ? `${alignRes.avgProgress}% avg · ${alignRes.atRisk} at risk`
          : "No objectives yet",
    },
    {
      key: "cashflow",
      name: "Cashflow",
      link: "/cashflow",
      status: !cashRes ? "empty" : cashRes.grossOutstanding > 0 ? "active" : "empty",
      headline: cashRes
        ? `₹${Math.round(cashRes.grossOutstanding).toLocaleString("en-IN")} outstanding`
        : "Unavailable",
    },
    {
      key: "meetings",
      name: "Meetings",
      link: "/meetings",
      status: meetingCount > 0 ? "active" : "empty",
      headline: meetingCount > 0 ? `${meetingCount} captured` : "None captured",
    },
    {
      key: "playbooks",
      name: "Playbooks",
      link: "/playbooks",
      status: !playRes ? "empty" : playRes.totalMatches > 0 ? "attention" : "active",
      headline: playRes ? `${playRes.totalMatches} actions ready` : "Unavailable",
    },
  ];

  // --- data coverage diagnostics ---------------------------------------------
  const coverage: CoverageItem[] = [
    { label: "Commitments", count: commitmentCount, link: "/dashboard" },
    { label: "Clients", count: clientCount, link: "/clients" },
    { label: "Projects", count: projectCount, link: "/graph" },
    { label: "Invoices", count: invoiceCount, link: "/revenue" },
    { label: "Meetings", count: meetingCount, link: "/meetings" },
    { label: "Integrations", count: integrationCount, link: "/settings?tab=integrations" },
  ];

  const gaps: string[] = [];
  if (commitmentCount === 0) gaps.push("No commitments tracked — ingest notes, email or chat to start.");
  if (clientCount === 0) gaps.push("No clients defined — relationship and revenue intelligence stays empty.");
  if (invoiceCount === 0) gaps.push("No invoices — cashflow and collections insights are unavailable.");
  if (projectCount === 0) gaps.push("No projects — strategic alignment has nothing to measure.");
  if (integrationCount === 0) gaps.push("No integrations connected — data must be added manually.");
  if (meetingCount === 0) gaps.push("No meetings captured — meeting intelligence is idle.");

  // --- cross-cutting insight feed --------------------------------------------
  const insights: MissionInsight[] = [];
  const add = (severity: Severity, source: string, text: string, link: string, id: string) =>
    insights.push({ id, severity, source, text, link });

  if (predRes) {
    for (const w of predRes.warnings.slice(0, 4)) {
      add(
        w.severity === "critical" ? "critical" : w.severity === "high" ? "high" : "medium",
        "Predictions",
        w.title,
        "/predictions",
        `warn:${w.id}`,
      );
    }
    const topChurn = predRes.churn[0];
    if (topChurn && topChurn.probability >= 60) {
      add(
        "high",
        "Predictions",
        `${topChurn.name} at ${topChurn.probability}% churn risk (₹${Math.round(topChurn.revenueAtRisk).toLocaleString("en-IN")} at risk)`,
        "/relationships",
        `churn:${topChurn.clientId}`,
      );
    }
  }
  if (relRes && relRes.cold > 0) {
    add("high", "Relationships", `${relRes.cold} account${relRes.cold === 1 ? "" : "s"} have gone cold`, "/relationships", "rel:cold");
  }
  if (relRes && relRes.coolingThisMonth > 0) {
    add("medium", "Relationships", `${relRes.coolingThisMonth} account${relRes.coolingThisMonth === 1 ? "" : "s"} cooling vs last month`, "/relationships", "rel:cooling");
  }
  if (alignRes && alignRes.atRisk > 0) {
    add("high", "Alignment", `${alignRes.atRisk} strategic objective${alignRes.atRisk === 1 ? "" : "s"} at risk`, "/alignment", "align:risk");
  }
  if (cashRes && cashRes.assumptions.hasCashBalance && cashRes.runwayWeeks !== null && cashRes.runwayWeeks < 8) {
    add("critical", "Cashflow", `Cash runs negative in ~${cashRes.runwayWeeks} weeks at current burn`, "/cashflow", "cash:runway");
  }
  if (cashRes && cashRes.grossOutstanding > 0) {
    add("medium", "Cashflow", `₹${Math.round(cashRes.grossOutstanding).toLocaleString("en-IN")} outstanding across invoices`, "/cashflow", "cash:outstanding");
  }
  if (playRes && playRes.totalMatches > 0) {
    add("medium", "Playbooks", `${playRes.totalMatches} automated action${playRes.totalMatches === 1 ? "" : "s"} ready to propose`, "/playbooks", "play:matches");
  }

  insights.sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]);

  const criticalCount = insights.filter((i) => i.severity === "critical").length;
  const highCount = insights.filter((i) => i.severity === "high").length;
  let headline: string;
  if (criticalCount > 0) {
    headline = `${criticalCount} critical issue${criticalCount === 1 ? "" : "s"} need your attention now.`;
  } else if (highCount > 0) {
    headline = `${highCount} item${highCount === 1 ? "" : "s"} worth attention today.`;
  } else if (commitmentCount === 0) {
    headline = "Your OS is empty — start by ingesting data.";
  } else {
    headline = `Everything's steady. OS health is ${osHealth}/100.`;
  }

  return {
    generatedAt: new Date().toISOString(),
    osHealth,
    osLabel,
    headline,
    modules,
    coverage,
    gaps,
    insights: insights.slice(0, 10),
    pillars,
  };
}

import { prisma } from "./prisma";
import { isOverdue, isDueToday } from "./dates";
import { formatINR } from "./invoices";

/**
 * NotebookLM-style node intelligence for the Knowledge Graph.
 *
 * Given a graph node (person / client / project) it gathers everything the OS
 * knows about that entity — its "sources" — then produces a grounded summary,
 * suggested questions, related topics to explore next, and recommendations that
 * route into the intelligence modules (Playbooks, Tone Radar, Relationships,
 * Cashflow, Workload, Predictions). A separate streaming chat answers questions
 * grounded ONLY in this node's context. Single-tenant, computed live.
 */

export type NodeType = "person" | "client" | "project";

export interface NodeRef {
  type: NodeType;
  entityId: string;
  label: string;
}

export interface SourceItem {
  kind: "commitment" | "invoice" | "client" | "project" | "person" | "meeting";
  label: string;
}

export interface RelatedTopic {
  type: NodeType;
  entityId: string;
  label: string;
  reason: string;
}

export interface Recommendation {
  title: string;
  detail: string;
  link: string;
  cta: string;
  tone: "default" | "danger" | "warning" | "success" | "brand";
}

export interface NodeBrief {
  ref: NodeRef;
  found: boolean;
  health: "critical" | "warning" | "healthy" | "idle";
  summary: string;
  stats: { label: string; value: string | number; accent?: boolean }[];
  sources: SourceItem[];
  suggestedQuestions: string[];
  relatedTopics: RelatedTopic[];
  recommendations: Recommendation[];
}

interface CommitmentLite {
  id: string;
  owner: string;
  task: string;
  client: string | null;
  project: string | null;
  status: string;
  deadline: Date | null;
  priority: string;
}

// --- context gathering ------------------------------------------------------

interface GatheredContext {
  ref: NodeRef;
  found: boolean;
  commitments: CommitmentLite[];
  open: number;
  overdue: number;
  done: number;
  dueSoon: number;
  highPriority: number;
  clientRecord?: { name: string; status: string; riskScore: number };
  projectRecord?: { name: string; status: string; client: string | null };
  outstanding: number;
  overdueInvoices: number;
  owners: string[];
  clients: string[];
  projects: string[];
  meetings: number;
  contextText: string;
}

function lc(s: string | null | undefined) {
  return (s ?? "").toLowerCase();
}

async function gather(ref: NodeRef): Promise<GatheredContext> {
  const allCommitments = await prisma.commitment.findMany({
    select: {
      id: true,
      owner: true,
      task: true,
      client: true,
      project: true,
      status: true,
      deadline: true,
      priority: true,
      personId: true,
      clientId: true,
      projectId: true,
    },
    orderBy: { deadline: "asc" },
  });

  let mine: typeof allCommitments = [];
  let clientRecord: GatheredContext["clientRecord"];
  let projectRecord: GatheredContext["projectRecord"];
  let outstanding = 0;
  let overdueInvoices = 0;
  let meetings = 0;
  let found = false;

  if (ref.type === "person") {
    const person = await prisma.person.findUnique({ where: { id: ref.entityId } });
    found = !!person;
    const name = person?.name ?? ref.label;
    mine = allCommitments.filter((c) => c.personId === ref.entityId || lc(c.owner) === lc(name));
  } else if (ref.type === "client") {
    const client = await prisma.client.findUnique({ where: { id: ref.entityId } });
    found = !!client;
    const name = client?.name ?? ref.label;
    if (client) clientRecord = { name: client.name, status: client.status, riskScore: client.riskScore };
    mine = allCommitments.filter((c) => c.clientId === ref.entityId || lc(c.client) === lc(name));
    const invoices = await prisma.invoice.findMany({
      where: { OR: [{ clientId: ref.entityId }, { clientName: name }] },
      select: { amount: true, paidAmount: true, status: true, dueDate: true },
    });
    for (const i of invoices) {
      if (i.status !== "paid" && i.status !== "written_off") {
        outstanding += Math.max(0, i.amount - i.paidAmount);
        if (isOverdue(i.dueDate, i.status)) overdueInvoices++;
      }
    }
  } else {
    const project = await prisma.project.findUnique({
      where: { id: ref.entityId },
      include: { client: true },
    });
    found = !!project;
    const name = project?.name ?? ref.label;
    if (project)
      projectRecord = { name: project.name, status: project.status, client: project.client?.name ?? null };
    mine = allCommitments.filter((c) => c.projectId === ref.entityId || lc(c.project) === lc(name));
  }

  const commitments: CommitmentLite[] = mine.map((c) => ({
    id: c.id,
    owner: c.owner,
    task: c.task,
    client: c.client,
    project: c.project,
    status: c.status,
    deadline: c.deadline,
    priority: c.priority,
  }));

  const open = commitments.filter((c) => c.status === "open" || c.status === "overdue").length;
  const overdue = commitments.filter((c) => isOverdue(c.deadline, c.status)).length;
  const done = commitments.filter((c) => c.status === "done").length;
  const dueSoon = commitments.filter(
    (c) => (c.status === "open" || c.status === "overdue") && (isDueToday(c.deadline) || withinDays(c.deadline, 3)),
  ).length;
  const highPriority = commitments.filter(
    (c) => c.priority === "high" && (c.status === "open" || c.status === "overdue"),
  ).length;

  const owners = Array.from(new Set(commitments.map((c) => c.owner).filter(Boolean)));
  const clients = Array.from(new Set(commitments.map((c) => c.client).filter((x): x is string => !!x)));
  const projects = Array.from(new Set(commitments.map((c) => c.project).filter((x): x is string => !!x)));

  // Meetings that mention this entity (best-effort, via title/summary).
  try {
    const ms = await prisma.meeting.findMany({ select: { title: true, summary: true } });
    meetings = ms.filter(
      (m) => lc(m.title).includes(lc(ref.label)) || lc(m.summary).includes(lc(ref.label)),
    ).length;
  } catch {
    meetings = 0;
  }

  const contextText = buildContextText(ref, {
    clientRecord,
    projectRecord,
    outstanding,
    overdueInvoices,
    commitments,
    owners,
    clients,
    projects,
  });

  return {
    ref,
    found,
    commitments,
    open,
    overdue,
    done,
    dueSoon,
    highPriority,
    clientRecord,
    projectRecord,
    outstanding,
    overdueInvoices,
    owners,
    clients,
    projects,
    meetings,
    contextText,
  };
}

function withinDays(deadline: Date | null, days: number): boolean {
  if (!deadline) return false;
  const diff = deadline.getTime() - Date.now();
  return diff >= 0 && diff <= days * 86_400_000;
}

function buildContextText(
  ref: NodeRef,
  d: {
    clientRecord?: GatheredContext["clientRecord"];
    projectRecord?: GatheredContext["projectRecord"];
    outstanding: number;
    overdueInvoices: number;
    commitments: CommitmentLite[];
    owners: string[];
    clients: string[];
    projects: string[];
  },
): string {
  const lines: string[] = [];
  lines.push(`Entity: ${ref.label} (${ref.type}).`);
  if (d.clientRecord)
    lines.push(`Client record: status ${d.clientRecord.status}, risk score ${d.clientRecord.riskScore}/100.`);
  if (d.projectRecord)
    lines.push(`Project record: status ${d.projectRecord.status}, client ${d.projectRecord.client ?? "none"}.`);
  if (ref.type === "client")
    lines.push(`Outstanding balance: ${formatINR(d.outstanding)}, overdue invoices: ${d.overdueInvoices}.`);
  if (d.owners.length) lines.push(`People involved: ${d.owners.join(", ")}.`);
  if (ref.type !== "client" && d.clients.length) lines.push(`Clients touched: ${d.clients.join(", ")}.`);
  if (ref.type !== "project" && d.projects.length) lines.push(`Projects: ${d.projects.join(", ")}.`);
  const snapshot = d.commitments.map((c) => ({
    owner: c.owner,
    task: c.task,
    client: c.client,
    project: c.project,
    status: isOverdue(c.deadline, c.status) ? "overdue" : c.status,
    deadline: c.deadline ? c.deadline.toISOString().slice(0, 10) : null,
    priority: c.priority,
  }));
  lines.push(`Commitments (${snapshot.length}): ${JSON.stringify(snapshot)}`);
  return lines.join("\n");
}

function healthOf(ctx: GatheredContext): NodeBrief["health"] {
  if (ctx.overdue > 0 || (ctx.clientRecord?.riskScore ?? 0) >= 60) return "critical";
  if (ctx.dueSoon > 0 || (ctx.clientRecord?.riskScore ?? 0) >= 30 || ctx.overdueInvoices > 0)
    return "warning";
  if (ctx.open > 0) return "healthy";
  return "idle";
}

// --- brief (summary + suggestions + recommendations + related) --------------

export async function getNodeBrief(ref: NodeRef): Promise<NodeBrief> {
  const ctx = await gather(ref);
  const health = healthOf(ctx);

  const stats: NodeBrief["stats"] = [
    { label: "Commitments", value: ctx.commitments.length },
    { label: "Open", value: ctx.open },
    { label: "Overdue", value: ctx.overdue, accent: ctx.overdue > 0 },
  ];
  if (ref.type === "client") {
    stats.push({ label: "Risk", value: ctx.clientRecord?.riskScore ?? 0, accent: (ctx.clientRecord?.riskScore ?? 0) >= 60 });
    if (ctx.outstanding > 0) stats.push({ label: "Outstanding", value: formatINR(ctx.outstanding), accent: ctx.overdueInvoices > 0 });
  } else if (ref.type === "person") {
    stats.push({ label: "Clients", value: ctx.clients.length });
  } else {
    stats.push({ label: "People", value: ctx.owners.length });
  }

  // Sources (NotebookLM "sources" analog).
  const sources: SourceItem[] = [];
  if (ctx.commitments.length)
    sources.push({ kind: "commitment", label: `${ctx.commitments.length} commitment${ctx.commitments.length === 1 ? "" : "s"}` });
  if (ref.type === "client") {
    if (ctx.clientRecord) sources.push({ kind: "client", label: `Client record · risk ${ctx.clientRecord.riskScore}` });
    if (ctx.outstanding > 0) sources.push({ kind: "invoice", label: `${formatINR(ctx.outstanding)} outstanding` });
  }
  if (ref.type === "project" && ctx.projectRecord)
    sources.push({ kind: "project", label: `Project · ${ctx.projectRecord.status}` });
  if (ctx.owners.length && ref.type !== "person")
    sources.push({ kind: "person", label: `${ctx.owners.length} ${ctx.owners.length === 1 ? "person" : "people"} involved` });
  if (ctx.meetings > 0)
    sources.push({ kind: "meeting", label: `${ctx.meetings} meeting${ctx.meetings === 1 ? "" : "s"} mention this` });

  return {
    ref,
    found: ctx.found,
    health,
    summary: buildSummary(ctx, health),
    stats,
    sources,
    suggestedQuestions: buildQuestions(ref, ctx),
    relatedTopics: await buildRelated(ref, ctx),
    recommendations: buildRecommendations(ref, ctx),
  };
}

function buildSummary(ctx: GatheredContext, health: NodeBrief["health"]): string {
  const { ref } = ctx;
  if (ctx.commitments.length === 0)
    return `Nothing is tracked against ${ref.label} yet. Capture some commitments to make this node intelligent.`;
  const parts: string[] = [];
  parts.push(`${ref.label} has ${ctx.open} open commitment${ctx.open === 1 ? "" : "s"}`);
  if (ctx.overdue > 0) parts.push(`${ctx.overdue} overdue`);
  if (ctx.dueSoon > 0) parts.push(`${ctx.dueSoon} due soon`);
  if (ref.type === "client") {
    if (ctx.clientRecord) parts.push(`risk ${ctx.clientRecord.riskScore}/100`);
    if (ctx.outstanding > 0) parts.push(`${formatINR(ctx.outstanding)} outstanding`);
  }
  if (ref.type === "person" && ctx.clients.length) parts.push(`serving ${ctx.clients.length} client${ctx.clients.length === 1 ? "" : "s"}`);
  const tail =
    health === "critical"
      ? " — needs attention now."
      : health === "warning"
        ? " — worth a look."
        : health === "healthy"
          ? " — on track."
          : ".";
  return parts.join(", ") + tail;
}

function buildQuestions(ref: NodeRef, ctx: GatheredContext): string[] {
  const n = ref.label;
  if (ref.type === "client") {
    return [
      `What's overdue for ${n}?`,
      `What have we promised ${n} recently?`,
      `Is ${n} at risk of churning, and why?`,
      `Who on the team works with ${n}?`,
      ctx.outstanding > 0 ? `What does ${n} owe us?` : `What's the next deadline for ${n}?`,
    ];
  }
  if (ref.type === "person") {
    return [
      `What is ${n} responsible for right now?`,
      `Is ${n} overloaded?`,
      `What's overdue on ${n}'s plate?`,
      `Which clients depend on ${n}?`,
      `What should ${n} prioritize this week?`,
    ];
  }
  return [
    `What's the status of ${n}?`,
    `What's blocking ${n}?`,
    `Who is working on ${n}?`,
    `What's overdue in ${n}?`,
    `What are the next deadlines for ${n}?`,
  ];
}

async function buildRelated(ref: NodeRef, ctx: GatheredContext): Promise<RelatedTopic[]> {
  const topics: RelatedTopic[] = [];
  try {
    if (ref.type === "client") {
      // Projects + people for this client.
      const projects = await prisma.project.findMany({
        where: { client: { name: ctx.clientRecord?.name ?? ref.label } },
        select: { id: true, name: true },
        take: 5,
      });
      for (const p of projects) topics.push({ type: "project", entityId: p.id, label: p.name, reason: "Project for this client" });
      const people = await prisma.person.findMany({
        where: { name: { in: ctx.owners } },
        select: { id: true, name: true },
        take: 5,
      });
      for (const p of people) topics.push({ type: "person", entityId: p.id, label: p.name, reason: "Works with this client" });
    } else if (ref.type === "person") {
      const clients = await prisma.client.findMany({
        where: { name: { in: ctx.clients } },
        select: { id: true, name: true },
        take: 6,
      });
      for (const c of clients) topics.push({ type: "client", entityId: c.id, label: c.name, reason: "Client this person serves" });
    } else {
      // project → client + people
      if (ctx.projectRecord?.client) {
        const client = await prisma.client.findFirst({
          where: { name: ctx.projectRecord.client },
          select: { id: true, name: true },
        });
        if (client) topics.push({ type: "client", entityId: client.id, label: client.name, reason: "Client of this project" });
      }
      const people = await prisma.person.findMany({
        where: { name: { in: ctx.owners } },
        select: { id: true, name: true },
        take: 5,
      });
      for (const p of people) topics.push({ type: "person", entityId: p.id, label: p.name, reason: "Working on this project" });
    }
  } catch (err) {
    console.error("[node-intelligence] related topics failed:", err);
  }
  return topics.slice(0, 8);
}

function buildRecommendations(ref: NodeRef, ctx: GatheredContext): Recommendation[] {
  const recs: Recommendation[] = [];
  const n = ref.label;

  if (ctx.overdue > 0) {
    recs.push({
      title: `${ctx.overdue} overdue item${ctx.overdue === 1 ? "" : "s"}`,
      detail: `Draft follow-ups to close the loop on ${n}.`,
      link: "/playbooks",
      cta: "Open Playbooks",
      tone: "danger",
    });
  }
  if (ref.type === "client") {
    const risk = ctx.clientRecord?.riskScore ?? 0;
    if (risk >= 30 || ctx.overdue > 0) {
      recs.push({
        title: "Relationship needs attention",
        detail: `Check ${n}'s warmth, last touch, and cooling signals.`,
        link: "/relationships",
        cta: "Open Relationships",
        tone: "warning",
      });
      recs.push({
        title: "Read the tone",
        detail: `See whether ${n}'s recent messages are turning negative.`,
        link: "/sentiment",
        cta: "Open Tone Radar",
        tone: "brand",
      });
    }
    if (risk >= 50) {
      recs.push({
        title: "Churn risk",
        detail: `${n} may be at risk — see the prediction and why.`,
        link: "/predictions",
        cta: "Open Predictions",
        tone: "danger",
      });
    }
    if (ctx.outstanding > 0) {
      recs.push({
        title: `${formatINR(ctx.outstanding)} outstanding`,
        detail: "See how this affects your cash runway.",
        link: "/cashflow",
        cta: "Open Cashflow",
        tone: "warning",
      });
    }
  }
  if (ref.type === "person" && ctx.open > 6) {
    recs.push({
      title: `${n} may be overloaded`,
      detail: `${ctx.open} open items — check team balance and rebalance.`,
      link: "/workload",
      cta: "Open Team Load",
      tone: "warning",
    });
  }
  if (ref.type === "project") {
    recs.push({
      title: "Track as an objective",
      detail: `See ${n}'s progress, momentum, and risk.`,
      link: "/alignment",
      cta: "Open Alignment",
      tone: "brand",
    });
  }
  // Always offer deep recall.
  recs.push({
    title: "Search the full memory",
    detail: `Recall anything ever said about ${n}.`,
    link: "/recall",
    cta: "Open Recall",
    tone: "default",
  });
  return recs.slice(0, 5);
}

// --- grounded chat context (for the streaming route) ------------------------

export async function getNodeChatContext(ref: NodeRef): Promise<string> {
  const ctx = await gather(ref);
  return ctx.contextText;
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isOverdue, isDueToday } from "@/lib/dates";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
const isOpen = (status: string) => status === "open" || status === "overdue";

function withinDays(deadline: Date | null, days: number): boolean {
  if (!deadline) return false;
  const now = Date.now();
  const diff = deadline.getTime() - now;
  return diff >= 0 && diff <= days * 86_400_000;
}

/**
 * POST /api/knowledge-graph/build
 * Derives canonical Person / Client / Project entities from all commitments,
 * computes client risk scores, links commitments to entities, and rebuilds the
 * KnowledgeNode / KnowledgeEdge graph. Idempotent — safe to re-run.
 */
export async function POST() {
  try {
    const commitments = await prisma.commitment.findMany();

    const ownerNames = Array.from(new Set(commitments.map((c) => c.owner).filter(Boolean)));
    const clientNames = Array.from(
      new Set(commitments.map((c) => c.client).filter((v): v is string => !!v)),
    );
    const projectNames = Array.from(
      new Set(commitments.map((c) => c.project).filter((v): v is string => !!v)),
    );

    // --- Persons: preserve existing (email/role), create unknowns -----------
    const existingPersons = await prisma.person.findMany();
    const personByName = new Map(existingPersons.map((p) => [norm(p.name), p]));
    for (const name of ownerNames) {
      if (!personByName.has(norm(name))) {
        const created = await prisma.person.create({ data: { name, isEmployee: true } });
        personByName.set(norm(name), created);
      }
    }

    // --- Clients: upsert + recompute risk score -----------------------------
    const existingClients = await prisma.client.findMany();
    const clientByName = new Map(existingClients.map((c) => [norm(c.name), c]));
    for (const name of clientNames) {
      const theirs = commitments.filter((c) => c.client && norm(c.client) === norm(name));
      const openOnes = theirs.filter((c) => isOpen(c.status));
      let risk = 0;
      for (const c of theirs) {
        if (isOverdue(c.deadline, c.status)) risk += 20;
        else if (isOpen(c.status) && (withinDays(c.deadline, 3) || isDueToday(c.deadline))) risk += 10;
      }
      if (openOnes.length > 3) risk += 5;
      risk = Math.min(100, risk);
      const status = risk >= 60 ? "at-risk" : risk >= 100 ? "churned" : "active";

      const existing = clientByName.get(norm(name));
      if (existing) {
        const updated = await prisma.client.update({
          where: { id: existing.id },
          data: { riskScore: risk, status },
        });
        clientByName.set(norm(name), updated);
      } else {
        const created = await prisma.client.create({ data: { name, riskScore: risk, status } });
        clientByName.set(norm(name), created);
      }
    }

    // --- Projects: upsert + link to client + flag delays --------------------
    const existingProjects = await prisma.project.findMany();
    const projectByName = new Map(existingProjects.map((p) => [norm(p.name), p]));
    for (const name of projectNames) {
      const theirs = commitments.filter((c) => c.project && norm(c.project) === norm(name));
      const clientName = theirs.find((c) => c.client)?.client ?? null;
      const clientId = clientName ? (clientByName.get(norm(clientName))?.id ?? null) : null;
      const delayed = theirs.some((c) => isOverdue(c.deadline, c.status));
      const status = delayed ? "delayed" : "active";

      const existing = projectByName.get(norm(name));
      if (existing) {
        const updated = await prisma.project.update({
          where: { id: existing.id },
          data: { clientId, status },
        });
        projectByName.set(norm(name), updated);
      } else {
        const created = await prisma.project.create({ data: { name, clientId, status } });
        projectByName.set(norm(name), created);
      }
    }

    // --- Link commitments to canonical entities -----------------------------
    for (const c of commitments) {
      const personId = personByName.get(norm(c.owner))?.id ?? null;
      const clientId = c.client ? (clientByName.get(norm(c.client))?.id ?? null) : null;
      const projectId = c.project ? (projectByName.get(norm(c.project))?.id ?? null) : null;
      if (personId !== c.personId || clientId !== c.clientId || projectId !== c.projectId) {
        await prisma.commitment.update({
          where: { id: c.id },
          data: { personId, clientId, projectId },
        });
      }
    }

    // --- Rebuild the node/edge graph (purely derived) -----------------------
    await prisma.knowledgeEdge.deleteMany();
    await prisma.knowledgeNode.deleteMany();

    const nodeByKey = new Map<string, string>(); // `${type}:${entityId}` -> nodeId
    const makeNode = async (
      type: string,
      entityId: string,
      link: { personId?: string; clientId?: string; projectId?: string },
    ) => {
      const node = await prisma.knowledgeNode.create({ data: { type, entityId, ...link } });
      nodeByKey.set(`${type}:${entityId}`, node.id);
      return node.id;
    };

    for (const p of personByName.values()) await makeNode("person", p.id, { personId: p.id });
    for (const c of clientByName.values()) await makeNode("client", c.id, { clientId: c.id });
    for (const pr of projectByName.values()) await makeNode("project", pr.id, { projectId: pr.id });

    const edges = new Map<string, { fromNodeId: string; toNodeId: string; relationship: string }>();
    const addEdge = (fromKey: string, toKey: string, relationship: string) => {
      const from = nodeByKey.get(fromKey);
      const to = nodeByKey.get(toKey);
      if (!from || !to) return;
      edges.set(`${from}|${to}|${relationship}`, { fromNodeId: from, toNodeId: to, relationship });
    };

    for (const c of commitments) {
      const personKey = c.personId ? `person:${c.personId}` : null;
      const clientKey = c.clientId ? `client:${c.clientId}` : null;
      const projectKey = c.projectId ? `project:${c.projectId}` : null;
      if (personKey && clientKey) addEdge(personKey, clientKey, "promised_to");
      if (personKey && projectKey) addEdge(personKey, projectKey, "assigned_to");
      if (projectKey && clientKey) addEdge(projectKey, clientKey, "belongs_to");
    }
    if (edges.size) {
      await prisma.knowledgeEdge.createMany({ data: Array.from(edges.values()) });
    }

    return NextResponse.json({
      persons: personByName.size,
      clients: clientByName.size,
      projects: projectByName.size,
      nodes: nodeByKey.size,
      edges: edges.size,
    });
  } catch (err) {
    console.error("[knowledge-graph/build] failed:", err);
    return NextResponse.json({ error: "Failed to build knowledge graph." }, { status: 500 });
  }
}

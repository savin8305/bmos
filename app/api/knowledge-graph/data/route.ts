import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isOverdue } from "@/lib/dates";
import type { GraphNode, GraphEdge, NodeType, Relationship } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const REL_LABEL: Record<string, string> = {
  assigned_to: "assigned to",
  belongs_to: "belongs to",
  depends_on: "depends on",
  promised_to: "promised to",
  works_with: "works with",
};

/** GET /api/knowledge-graph/data — nodes + edges + stats for the visualization. */
export async function GET() {
  try {
    const [nodes, edges, persons, clients, projects, commitments] = await Promise.all([
      prisma.knowledgeNode.findMany(),
      prisma.knowledgeEdge.findMany(),
      prisma.person.findMany(),
      prisma.client.findMany(),
      prisma.project.findMany(),
      prisma.commitment.findMany({
        select: { personId: true, clientId: true, projectId: true, status: true, deadline: true },
      }),
    ]);

    const personById = new Map(persons.map((p) => [p.id, p]));
    const clientById = new Map(clients.map((c) => [c.id, c]));
    const projectById = new Map(projects.map((p) => [p.id, p]));

    const countBy = (key: "personId" | "clientId" | "projectId") => {
      const m = new Map<string, number>();
      for (const c of commitments) {
        const id = c[key];
        if (id) m.set(id, (m.get(id) ?? 0) + 1);
      }
      return m;
    };
    const personCounts = countBy("personId");
    const clientCounts = countBy("clientId");
    const projectCounts = countBy("projectId");

    const graphNodes: GraphNode[] = [];
    for (const n of nodes) {
      const type = n.type as NodeType;
      if (type === "person") {
        const p = personById.get(n.entityId);
        if (!p) continue;
        graphNodes.push({
          id: n.id,
          type,
          label: p.name,
          commitmentCount: personCounts.get(p.id) ?? 0,
          data: { entityId: p.id, role: p.role, isEmployee: p.isEmployee },
        });
      } else if (type === "client") {
        const c = clientById.get(n.entityId);
        if (!c) continue;
        graphNodes.push({
          id: n.id,
          type,
          label: c.name,
          riskScore: c.riskScore,
          commitmentCount: clientCounts.get(c.id) ?? 0,
          data: { entityId: c.id, status: c.status, riskScore: c.riskScore },
        });
      } else if (type === "project") {
        const pr = projectById.get(n.entityId);
        if (!pr) continue;
        graphNodes.push({
          id: n.id,
          type,
          label: pr.name,
          commitmentCount: projectCounts.get(pr.id) ?? 0,
          data: { entityId: pr.id, status: pr.status },
        });
      }
    }

    const graphEdges: GraphEdge[] = edges.map((e) => ({
      id: e.id,
      source: e.fromNodeId,
      target: e.toNodeId,
      relationship: e.relationship as Relationship,
      label: REL_LABEL[e.relationship] ?? e.relationship,
    }));

    const overdueCommitments = commitments.filter((c) => isOverdue(c.deadline, c.status)).length;

    return NextResponse.json({
      nodes: graphNodes,
      edges: graphEdges,
      stats: {
        totalPeople: persons.length,
        totalClients: clients.length,
        totalProjects: projects.length,
        atRiskClients: clients.filter((c) => c.riskScore >= 60 || c.status === "at-risk").length,
        overdueCommitments,
      },
    });
  } catch (err) {
    console.error("[knowledge-graph/data] failed:", err);
    return NextResponse.json({ error: "Failed to load graph data." }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isOverdue, isDueToday } from "@/lib/dates";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface Derived {
  key: string;
  type: string;
  title: string;
  description: string;
  linkTo: string;
  active: boolean;
}

const plural = (n: number, s: string) => `${n} ${s}${n === 1 ? "" : "s"}`;

/** Current, live alerts derived from the data (deduped by a stable `key`). */
async function computeDerived(): Promise<Derived[]> {
  const [commitments, atRisk, pending] = await Promise.all([
    prisma.commitment.findMany({ select: { status: true, deadline: true, needsReview: true } }),
    prisma.client.count({ where: { OR: [{ riskScore: { gte: 60 } }, { status: "at-risk" }] } }),
    prisma.approvalRequest.count({ where: { status: "pending" } }),
  ]);

  let overdue = 0,
    dueToday = 0,
    needsReview = 0;
  for (const c of commitments) {
    if (isOverdue(c.deadline, c.status)) overdue++;
    else if (c.status !== "done" && c.status !== "cancelled" && isDueToday(c.deadline)) dueToday++;
    if (c.needsReview) needsReview++;
  }

  return [
    {
      key: "overdue",
      type: "critical",
      title: `${plural(overdue, "commitment")} overdue`,
      description: "Past their deadline and still open.",
      linkTo: "/dashboard",
      active: overdue > 0,
    },
    {
      key: "due-today",
      type: "warning",
      title: `${plural(dueToday, "commitment")} due today`,
      description: "Due before the end of the day.",
      linkTo: "/dashboard",
      active: dueToday > 0,
    },
    {
      key: "needs-review",
      type: "ai",
      title: `${plural(needsReview, "AI extraction")} need review`,
      description: "Low-confidence items awaiting your confirmation.",
      linkTo: "/review",
      active: needsReview > 0,
    },
    {
      key: "at-risk",
      type: "warning",
      title: `${plural(atRisk, "client")} at risk`,
      description: "Rising risk score — may need attention.",
      linkTo: "/clients",
      active: atRisk > 0,
    },
    {
      key: "pending-approvals",
      type: "info",
      title: `${plural(pending, "action")} awaiting approval`,
      description: "AI agents proposed actions for your decision.",
      linkTo: "/approvals",
      active: pending > 0,
    },
  ];
}

async function syncDerived() {
  const derived = await computeDerived();
  for (const d of derived) {
    if (d.active) {
      // findFirst (not findUnique) so the tenant interceptor scopes by businessId.
      const existing = await prisma.notification.findFirst({ where: { key: d.key } });
      if (!existing) {
        await prisma.notification.create({
          data: { key: d.key, type: d.type, title: d.title, description: d.description, linkTo: d.linkTo },
        });
      } else if (!existing.dismissed) {
        // Refresh the text (e.g. count changed); leave read/dismissed alone.
        await prisma.notification.update({
          where: { id: existing.id },
          data: { type: d.type, title: d.title, description: d.description, linkTo: d.linkTo },
        });
      }
    } else {
      // Alert resolved — remove it entirely so it can re-fire fresh later.
      await prisma.notification.deleteMany({ where: { key: d.key } });
    }
  }
}

export async function GET() {
  // Defensive: if the Prisma client in memory predates the migration (dev server
  // not yet restarted), degrade gracefully instead of 500-ing the header.
  if (!(prisma as unknown as { notification?: unknown }).notification) {
    return NextResponse.json({ notifications: [], unreadCount: 0, stale: true });
  }
  try {
    await syncDerived();
    const notifications = await prisma.notification.findMany({
      where: { dismissed: false },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    const unreadCount = notifications.filter((n) => !n.read).length;
    return NextResponse.json({ notifications, unreadCount });
  } catch (err) {
    console.error("[notifications] GET failed:", err);
    return NextResponse.json({ notifications: [], unreadCount: 0 });
  }
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    /* empty body ok */
  }
  const action = String(body.action ?? "");
  try {
    if (action === "readAll") {
      await prisma.notification.updateMany({ where: { read: false }, data: { read: true } });
    } else if (action === "read" && body.id) {
      await prisma.notification.update({ where: { id: String(body.id) }, data: { read: true } });
    } else if (action === "create") {
      await prisma.notification.create({
        data: {
          type: String(body.type ?? "info"),
          title: String(body.title ?? ""),
          description: body.description ? String(body.description) : null,
          linkTo: body.linkTo ? String(body.linkTo) : null,
        },
      });
    } else {
      return NextResponse.json({ error: "Unknown action." }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[notifications] POST failed:", err);
    return NextResponse.json({ error: "Action failed." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  try {
    await prisma.notification.update({ where: { id }, data: { dismissed: true } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[notifications] DELETE failed:", err);
    return NextResponse.json({ error: "Dismiss failed." }, { status: 500 });
  }
}

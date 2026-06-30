import { NextRequest, NextResponse } from "next/server";
import {
  differenceInCalendarDays,
  eachDayOfInterval,
  format,
  isSameDay,
  subDays,
} from "date-fns";
import { prisma } from "@/lib/prisma";
import { isOverdue } from "@/lib/dates";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/analytics/owner/:name — per-owner commitment stats + 30-day trend. */
export async function GET(_req: NextRequest, { params }: { params: { name: string } }) {
  try {
    const name = decodeURIComponent(params.name);

    const commitments = await prisma.commitment.findMany({
      where: { owner: { equals: name, mode: "insensitive" } },
      orderBy: [{ deadline: "asc" }, { createdAt: "desc" }],
    });

    const assigned = commitments.length;
    const completed = commitments.filter((c) => c.status === "done").length;
    const overdue = commitments.filter((c) => isOverdue(c.deadline, c.status)).length;
    const completionRate = assigned > 0 ? Math.round((completed / assigned) * 100) : 0;
    const doneOnes = commitments.filter((c) => c.status === "done");
    const avgDays = doneOnes.length
      ? Math.round(
          doneOnes.reduce(
            (s, c) =>
              s + Math.max(0, differenceInCalendarDays(new Date(c.updatedAt), new Date(c.createdAt))),
            0,
          ) / doneOnes.length,
        )
      : 0;

    const stats = { assigned, completed, overdue, completionRate, avgDays };

    const now = new Date();
    const days = eachDayOfInterval({ start: subDays(now, 29), end: now });
    const dailyTrend = days.map((day) => ({
      date: format(day, "yyyy-MM-dd"),
      created: commitments.filter((c) => isSameDay(new Date(c.createdAt), day)).length,
      completed: commitments.filter(
        (c) => c.status === "done" && isSameDay(new Date(c.updatedAt), day),
      ).length,
    }));

    return NextResponse.json({ owner: name, stats, dailyTrend, commitments });
  } catch (err) {
    console.error("[analytics/owner/:name] failed:", err);
    return NextResponse.json({ error: "Could not load owner analytics." }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { entitlementsFor, type PlanId } from "@/lib/plans";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/auth/me — the current user, their business + plan, and entitlements. */
export async function GET() {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ authenticated: false });
  }
  try {
    const user = await prisma.user.findUnique({
      where: { id: session.uid },
      include: { business: true },
    });
    if (!user) {
      return NextResponse.json({ authenticated: false });
    }
    const plan = user.business.plan as PlanId;
    return NextResponse.json({
      authenticated: true,
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
      business: {
        id: user.business.id,
        name: user.business.name,
        plan,
        planStatus: user.business.planStatus,
        trialEndsAt: user.business.trialEndsAt,
      },
      entitlements: entitlementsFor(plan),
    });
  } catch (err) {
    console.error("[auth/me] failed:", err);
    return NextResponse.json({ authenticated: false }, { status: 500 });
  }
}

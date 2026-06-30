import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getSession,
  createSessionToken,
  SESSION_COOKIE,
  sessionCookieOptions,
} from "@/lib/auth";
import { PLAN_ORDER, type PlanId } from "@/lib/plans";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VALID = Object.keys(PLAN_ORDER) as PlanId[];

/**
 * POST /api/billing/plan — { plan } — change the business's plan.
 * Stage 1: updates the plan directly (no payment). Stripe checkout lands later;
 * this is where the checkout session would be created/confirmed.
 */
export async function POST(req: Request) {
  const session = getSession();
  if (!session) return NextResponse.json({ error: "Not authenticated." }, { status: 401 });

  try {
    const body = (await req.json().catch(() => ({}))) as { plan?: string };
    const plan = body.plan as PlanId;
    if (!plan || !VALID.includes(plan)) {
      return NextResponse.json({ error: "Invalid plan." }, { status: 400 });
    }
    // Only owners/admins can change the plan.
    if (session.role !== "owner" && session.role !== "admin") {
      return NextResponse.json({ error: "Only an owner or admin can change the plan." }, { status: 403 });
    }

    const business = await prisma.business.update({
      where: { id: session.bid },
      data: { plan, planStatus: "active" },
    });

    // Reissue the cookie so the token's plan stays in sync.
    const token = createSessionToken({
      uid: session.uid,
      bid: session.bid,
      plan: business.plan as PlanId,
      role: session.role,
      email: session.email,
    });
    const res = NextResponse.json({ business: { id: business.id, name: business.name, plan: business.plan } });
    res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
    return res;
  } catch (err) {
    console.error("[billing/plan] failed:", err);
    return NextResponse.json({ error: "Could not update plan." }, { status: 500 });
  }
}

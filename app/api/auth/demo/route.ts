import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { runWithBusiness } from "@/lib/tenant";
import { hashPassword, createSessionToken, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import type { PlanId } from "@/lib/plans";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DEMO_EMAIL = "demo@bizmemory.app";
const DEMO_PASSWORD = "demo1234";

/**
 * POST /api/auth/demo — one-click demo login.
 * Uses a DEDICATED, isolated demo Business that belongs only to the demo user —
 * it is never the same tenant as any real signup. Sample data lives strictly
 * inside this demo tenant, so a real/new account is never selected, upgraded,
 * or seeded. The demo workspace is on the Enterprise plan so every feature shows.
 */
export async function POST() {
  try {
    // The demo tenant is identified by the demo user, not by "the oldest business".
    // This guarantees the demo can never touch a real signup's workspace.
    const existingDemoUser = await prisma.user.findUnique({
      where: { email: DEMO_EMAIL },
      select: { businessId: true },
    });

    let businessId: string;
    if (existingDemoUser?.businessId) {
      businessId = existingDemoUser.businessId;
      // Keep the demo workspace on the enterprise plan so the full product shows.
      await prisma.business.update({ where: { id: businessId }, data: { plan: "enterprise" } });
    } else {
      // No demo tenant yet — create a brand-new isolated one just for the demo.
      const business = await prisma.business.create({
        data: { name: "BizMemory Demo Co.", plan: "enterprise" },
      });
      businessId = business.id;
    }

    const user = await prisma.user.upsert({
      where: { email: DEMO_EMAIL },
      update: { passwordHash: hashPassword(DEMO_PASSWORD), lastLoginAt: new Date() },
      create: {
        email: DEMO_EMAIL,
        name: "Demo Founder",
        passwordHash: hashPassword(DEMO_PASSWORD),
        role: "member",
        businessId,
      },
    });

    // Seed sample rows ONLY inside the isolated demo tenant's context.
    await runWithBusiness(businessId, seedIfEmpty);

    const token = createSessionToken({
      uid: user.id,
      bid: businessId,
      plan: "enterprise" as PlanId,
      role: user.role,
      email: user.email,
    });
    const res = NextResponse.json({ ok: true, redirect: "/command-center" });
    res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
    return res;
  } catch (err) {
    console.error("[auth/demo] failed:", err);
    return NextResponse.json({ error: "Could not start the demo." }, { status: 500 });
  }
}

/** Give the demo something to look at if the workspace has no commitments yet. */
async function seedIfEmpty() {
  const count = await prisma.commitment.count();
  if (count > 0) return;
  const now = Date.now();
  const day = 86_400_000;
  await prisma.client.createMany({
    data: [
      { name: "Acme Corp", status: "at-risk", riskScore: 68 },
      { name: "Beta Ltd", status: "active", riskScore: 15 },
    ],
    skipDuplicates: true,
  });
  await prisma.commitment.createMany({
    data: [
      { owner: "Priya", task: "Send the Pro-plan proposal to Acme Corp", client: "Acme Corp", deadline: new Date(now - 2 * day), status: "overdue", priority: "high", sourceType: "sales_call" },
      { owner: "Priya", task: "Confirm 20% discount with manager for Acme", client: "Acme Corp", deadline: new Date(now + 1 * day), status: "open", priority: "high", sourceType: "sales_call" },
      { owner: "Rahul", task: "Deliver API integration for Beta Ltd", client: "Beta Ltd", deadline: new Date(now + 7 * day), status: "open", priority: "medium", sourceType: "meeting" },
      { owner: "Priya", task: "Schedule onboarding demo for Beta Ltd", client: "Beta Ltd", deadline: new Date(now + 3 * day), status: "open", priority: "low", sourceType: "email" },
      { owner: "Rahul", task: "Share weekly status report", deadline: new Date(now - 1 * day), status: "done", priority: "medium", sourceType: "manual" },
    ],
  });
}

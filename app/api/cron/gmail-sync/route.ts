import { NextRequest, NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron";
import { syncGmail, processGmail } from "@/lib/gmail";
import { listAllIntegrations, hasGoogleConfig } from "@/lib/integrations";
import { runWithBusiness } from "@/lib/tenant";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Hourly Gmail sync + process, per tenant. Configured in vercel.json. */
async function run(req: NextRequest) {
  // Fail closed in production: a missing/empty CRON_SECRET must reject the
  // request before any processing, regardless of the helper's internals.
  if (process.env.NODE_ENV === "production" && !process.env.CRON_SECRET) {
    console.error("[cron/gmail-sync] CRON_SECRET is not set in production — rejecting.");
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!isCronAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!hasGoogleConfig()) {
    return NextResponse.json({ skipped: "Gmail not configured." });
  }
  const integrations = await listAllIntegrations("gmail");
  if (integrations.length === 0) {
    return NextResponse.json({ skipped: "Gmail not connected." });
  }
  // Each tenant's Gmail is synced inside its own business context so all
  // ingested emails/commitments are isolated to that tenant.
  const results: unknown[] = [];
  for (const integ of integrations) {
    if (!integ.businessId) continue;
    try {
      await runWithBusiness(integ.businessId, async () => {
        const newEmails = await syncGmail();
        const processed = await processGmail(30);
        results.push({ businessId: integ.businessId, newEmails, ...processed });
      });
    } catch (err) {
      console.error(`[cron/gmail-sync] tenant ${integ.businessId} failed:`, err);
      results.push({ businessId: integ.businessId, error: true });
    }
  }
  return NextResponse.json({ tenants: results.length, results, ranAt: new Date().toISOString() });
}

export async function GET(req: NextRequest) {
  return run(req);
}
export async function POST(req: NextRequest) {
  return run(req);
}

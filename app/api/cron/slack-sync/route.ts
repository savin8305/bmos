import { NextRequest, NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron";
import { syncSlack, processSlack } from "@/lib/slack";
import { listAllIntegrations } from "@/lib/integrations";
import { runWithBusiness } from "@/lib/tenant";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Hourly Slack sync + process, per tenant. Configured in vercel.json. */
async function run(req: NextRequest) {
  // Fail closed: in production a missing/empty CRON_SECRET must reject before any processing.
  if (process.env.NODE_ENV === "production" && !process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!isCronAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const integrations = await listAllIntegrations("slack");
  if (integrations.length === 0) {
    return NextResponse.json({ skipped: "Slack not connected." });
  }
  const results: unknown[] = [];
  for (const integ of integrations) {
    if (!integ.businessId) continue;
    try {
      await runWithBusiness(integ.businessId, async () => {
        const sync = await syncSlack();
        const processed = await processSlack(40);
        results.push({ businessId: integ.businessId, ...sync, ...processed });
      });
    } catch (err) {
      console.error(`[cron/slack-sync] tenant ${integ.businessId} failed:`, err);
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

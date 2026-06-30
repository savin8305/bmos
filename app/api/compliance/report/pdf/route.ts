import { NextRequest, NextResponse } from "next/server";
import React from "react";
import { Document, Page, Text, View, StyleSheet, renderToBuffer } from "@react-pdf/renderer";
import { format } from "date-fns";
import { buildComplianceReport } from "@/lib/compliance";
import type { ComplianceReport } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const styles = StyleSheet.create({
  page: { padding: 36, fontSize: 10, fontFamily: "Helvetica", color: "#111" },
  h1: { fontSize: 18, fontFamily: "Helvetica-Bold", marginBottom: 2 },
  sub: { fontSize: 9, color: "#666", marginBottom: 14 },
  section: { fontSize: 12, fontFamily: "Helvetica-Bold", marginTop: 14, marginBottom: 6 },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2 },
  key: { color: "#444" },
  val: { fontFamily: "Helvetica-Bold" },
  note: { fontSize: 8, color: "#888", marginTop: 24 },
});

function buildDocument(report: ComplianceReport) {
  const e = React.createElement;
  const kv = (k: string, v: string | number) =>
    e(View, { style: styles.row, key: k }, e(Text, { style: styles.key }, k), e(Text, { style: styles.val }, String(v)));

  const a = report.approvalStats;
  return e(
    Document,
    {},
    e(
      Page,
      { size: "A4", style: styles.page },
      e(Text, { style: styles.h1 }, "AI Governance & Compliance Report"),
      e(
        Text,
        { style: styles.sub },
        `Period: ${format(new Date(report.period.from), "MMM d, yyyy")} – ${format(new Date(report.period.to), "MMM d, yyyy")}`,
      ),

      e(Text, { style: styles.section }, "Activity"),
      kv("Total actions recorded", report.totalActions),
      kv("By humans", report.byActor.human),
      kv("By AI agents", Object.values(report.byActor.ai_agents).reduce((s, n) => s + n, 0)),
      kv("By system", report.byActor.system),
      kv("By integrations", report.byActor.integration),

      e(Text, { style: styles.section }, "Approvals"),
      kv("Total requests", a.totalRequests),
      kv("Approved", a.approved),
      kv("Auto-approved", a.autoApproved),
      kv("Rejected", a.rejected),
      kv("Expired (unreviewed)", a.expired),
      kv("Still pending", a.pending),

      e(Text, { style: styles.section }, "Data changes"),
      ...Object.entries(report.dataChanges).map(([entity, c]) =>
        kv(entity, `${c.creates} created · ${c.updates} updated · ${c.deletes} deleted`),
      ),
      Object.keys(report.dataChanges).length === 0
        ? e(Text, { style: styles.key }, "No data changes in this period.")
        : null,

      e(Text, { style: styles.section }, "AI accuracy"),
      kv("Extractions scored", report.aiAccuracy.totalScored),
      kv("Review accuracy", `${report.aiAccuracy.overallAccuracy}%`),

      e(Text, { style: styles.section }, "Flagged (low-confidence, never reviewed)"),
      kv("Count", report.flaggedItems.length),

      e(
        Text,
        { style: styles.note },
        `Generated ${format(new Date(report.period.to), "PPpp")} — BizMemory AI governance. Every action above is individually traceable in the audit log.`,
      ),
    ),
  );
}

/** GET /api/compliance/report/pdf?from=&to= — downloadable PDF. */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const to = sp.get("to") ? new Date(sp.get("to") as string) : new Date();
  const from = sp.get("from")
    ? new Date(sp.get("from") as string)
    : new Date(to.getTime() - 30 * 24 * 60 * 60 * 1000);
  try {
    const report = await buildComplianceReport(
      isNaN(from.getTime()) ? new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) : from,
      isNaN(to.getTime()) ? new Date() : to,
    );
    const buffer = await renderToBuffer(buildDocument(report));
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="compliance-report.pdf"`,
      },
    });
  } catch (err) {
    console.error("[compliance/report/pdf] failed:", err);
    return NextResponse.json({ error: "Could not generate the PDF." }, { status: 500 });
  }
}

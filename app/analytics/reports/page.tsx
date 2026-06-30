"use client";

import Link from "next/link";
import {
  ClipboardList,
  Wallet,
  Users,
  UserCheck,
  FileText,
  ArrowRight,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/PageHeader";
import type { ReportType } from "@/lib/types";

interface ReportCardDef {
  type: ReportType;
  title: string;
  description: string;
  icon: typeof FileText;
}

const REPORTS: ReportCardDef[] = [
  {
    type: "commitments",
    title: "Commitment Report",
    description: "Every commitment with owner, client, deadline and status — filter by team, client or source.",
    icon: ClipboardList,
  },
  {
    type: "invoices",
    title: "Invoice & Collections",
    description: "Invoices with amounts, due dates and payment status. Track outstanding and collected revenue.",
    icon: Wallet,
  },
  {
    type: "clients",
    title: "Client Health",
    description: "Risk scores, open commitments and outstanding balances across all of your clients.",
    icon: Users,
  },
  {
    type: "team",
    title: "Team Performance",
    description: "Per-member assigned, completed and overdue commitments with completion rates.",
    icon: UserCheck,
  },
  {
    type: "executive",
    title: "Executive Summary",
    description: "A one-page roll-up of the key commitment, revenue and client KPIs for the period.",
    icon: FileText,
  },
];

export default function ReportsPage() {
  return (
    <div>
      <PageHeader
        title="Reports"
        subtitle="Build a custom report, preview it, and export to CSV or PDF."
      />

      <div className="space-y-6 px-6 py-6 md:px-8">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {REPORTS.map((r) => {
            const Icon = r.icon;
            return (
              <Link key={r.type} href={`/analytics/reports/builder?type=${r.type}`} className="group">
                <Card className="h-full transition-colors hover:border-foreground/20">
                  <CardHeader>
                    <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-muted text-foreground">
                      <Icon className="size-5" />
                    </div>
                    <CardTitle className="flex items-center gap-2">
                      {r.title}
                      <ArrowRight className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                    </CardTitle>
                    <CardDescription>{r.description}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <span className="text-sm font-medium text-foreground">Build report</span>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}

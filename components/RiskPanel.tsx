"use client";

import useSWR from "swr";
import { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight, RefreshCw, AlertTriangle, ArrowRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { Risk, RiskSeverity } from "@/lib/types";

const SEVERITY_STYLES: Record<RiskSeverity, string> = {
  critical: "border-red-300 bg-red-50 dark:border-red-900/60 dark:bg-red-950/40",
  high: "border-orange-300 bg-orange-50 dark:border-orange-900/60 dark:bg-orange-950/40",
  medium: "border-amber-300 bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/40",
  low: "border-border bg-muted/40",
};
const SEVERITY_BADGE: Record<RiskSeverity, "red" | "amber" | "gray"> = {
  critical: "red",
  high: "red",
  medium: "amber",
  low: "gray",
};

export function RiskPanel() {
  const [open, setOpen] = useState(true);
  const { data, error, isLoading, isValidating, mutate } = useSWR<{ risks: Risk[]; error?: string }>(
    "/api/intelligence/risks",
    { revalidateOnFocus: false },
  );
  const risks = data?.risks ?? [];

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 p-4">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex min-w-0 items-center gap-2 text-left"
        >
          {open ? (
            <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
          ) : (
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
          )}
          <AlertTriangle className="size-4 shrink-0 text-orange-500" />
          <span className="font-semibold">Business Risks Detected</span>
          {risks.length > 0 && <Badge variant="red">{risks.length}</Badge>}
        </button>
        <div className="flex items-center gap-1">
          <Link href="/graph" className="hidden text-xs text-blue-600 hover:underline sm:inline dark:text-blue-400">
            View full graph →
          </Link>
          <Button variant="ghost" size="sm" onClick={() => mutate()} disabled={isValidating}>
            <RefreshCw className={cn("size-4", isValidating && "animate-spin")} />
          </Button>
        </div>
      </div>

      {open && (
        <div className="border-t border-border p-4">
          {isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : error || data?.error ? (
            <p className="text-sm text-muted-foreground">
              {data?.error || "Couldn't run risk analysis."}{" "}
              <button onClick={() => mutate()} className="text-blue-600 underline dark:text-blue-400">
                Retry
              </button>
            </p>
          ) : risks.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No notable risks right now. (Tip: run “Rebuild” on the{" "}
              <Link href="/graph" className="text-blue-600 underline dark:text-blue-400">
                Knowledge Graph
              </Link>{" "}
              to refresh client risk scores.)
            </p>
          ) : (
            <div className="space-y-2">
              {risks.map((risk, i) => (
                <div
                  key={i}
                  className={cn("rounded-lg border p-3", SEVERITY_STYLES[risk.severity])}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={SEVERITY_BADGE[risk.severity]}>{risk.severity}</Badge>
                    <span className="font-medium">{risk.title}</span>
                  </div>
                  <p className="mt-1 text-sm text-foreground/80">{risk.description}</p>
                  {risk.affectedEntities.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {risk.affectedEntities.map((e) => (
                        <Badge key={e} variant="secondary" className="font-normal">
                          {e}
                        </Badge>
                      ))}
                    </div>
                  )}
                  {risk.suggestedAction && (
                    <p className="mt-2 flex items-start gap-1.5 text-sm">
                      <ArrowRight className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                      <span className="text-foreground/90">{risk.suggestedAction}</span>
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

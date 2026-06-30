"use client";

import Link from "next/link";
import { Lock, Sparkles, ArrowRight } from "lucide-react";
import { FEATURE_LABEL, FEATURE_MIN_PLAN, planInfo, type Feature, type PlanId } from "@/lib/plans";

/** Shown in place of a gated page when the current plan doesn't include it. */
export function UpgradeWall({ feature, currentPlan }: { feature: Feature; currentPlan?: PlanId }) {
  const required = FEATURE_MIN_PLAN[feature];
  const reqInfo = planInfo(required);
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-brand/10 text-brand">
          <Lock className="size-6" />
        </div>
        <h1 className="mt-4 text-xl font-bold tracking-tight">{FEATURE_LABEL[feature]} is a {reqInfo.name} feature</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {currentPlan ? (
            <>
              You&apos;re on the <span className="font-medium capitalize">{currentPlan}</span> plan. Upgrade to{" "}
              <span className="font-medium">{reqInfo.name}</span> to unlock {FEATURE_LABEL[feature].toLowerCase()}.
            </>
          ) : (
            <>Upgrade to {reqInfo.name} to unlock this.</>
          )}
        </p>
        <div className="mt-4 rounded-xl bg-muted/40 p-3 text-left">
          <p className="mb-1 inline-flex items-center gap-1.5 text-xs font-semibold text-brand">
            <Sparkles className="size-3" /> {reqInfo.name} includes
          </p>
          <ul className="space-y-0.5 text-xs text-muted-foreground">
            {reqInfo.highlights.slice(0, 4).map((h, i) => (
              <li key={i}>· {h}</li>
            ))}
          </ul>
        </div>
        <Link
          href="/settings/billing"
          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand/90"
        >
          View plans & upgrade <ArrowRight className="size-4" />
        </Link>
      </div>
    </div>
  );
}

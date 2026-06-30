"use client";

import Link from "next/link";
import { CheckCircle2, Circle, ArrowRight, Sparkles, Rocket } from "lucide-react";
import { Card } from "@/components/ui/card";
import { useActivation } from "./useActivation";
import { cn } from "@/lib/utils";

/**
 * The calm first-run guide. Shows a full welcome + checklist when the account is
 * fresh, shrinks to a slim progress strip once the core loop is done, and
 * disappears entirely once the owner is fully set up. This is what keeps the
 * 18-module product from overwhelming someone on day one.
 */
export function GettingStarted({ variant = "auto" }: { variant?: "auto" | "full" | "compact" }) {
  const { activation, loading } = useActivation();
  if (loading || !activation) return null;
  if (activation.completedSteps >= activation.totalSteps) return null; // fully set up — get out of the way

  const pct = Math.round((activation.completedSteps / activation.totalSteps) * 100);
  const compact = variant === "compact" || (variant === "auto" && activation.allEssentialDone);

  if (compact) {
    const next = activation.nextStep;
    return (
      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <ProgressRing pct={pct} />
          <div className="min-w-0">
            <p className="text-sm font-medium">You&apos;re {pct}% set up</p>
            <p className="truncate text-xs text-muted-foreground">
              {next ? `Next: ${next.label}` : "Nearly there — finish the optional steps."}
            </p>
          </div>
        </div>
        {next && (
          <Link
            href={next.href}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-brand px-3 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90"
          >
            {next.cta} <ArrowRight className="size-4" />
          </Link>
        )}
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden border-brand/20 bg-gradient-to-br from-brand/[0.07] to-card p-6">
      <div className="flex items-start gap-4">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand/15 text-brand">
          <Rocket className="size-6" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-bold tracking-tight">Let&apos;s give your business a memory</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Three quick steps and the OS starts paying off. We&apos;ll reveal the deeper
            intelligence — predictions, relationships, cashflow — as your data builds up.
          </p>
        </div>
      </div>

      {/* progress */}
      <div className="mt-5">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {activation.completedSteps} of {activation.totalSteps} done
          </span>
          <span className="font-mono font-semibold text-brand">{pct}%</span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-brand transition-all duration-700"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* steps */}
      <ol className="mt-5 space-y-1.5">
        {activation.checklist.map((step) => (
          <li key={step.id}>
            <Link
              href={step.href}
              className={cn(
                "group flex items-center gap-3 rounded-xl border border-transparent px-3 py-2.5 transition-colors",
                step.done ? "opacity-60" : "border-border bg-card hover:border-brand/40 hover:bg-muted/40",
              )}
            >
              {step.done ? (
                <CheckCircle2 className="size-5 shrink-0 text-success" />
              ) : (
                <Circle className="size-5 shrink-0 text-muted-foreground/50" />
              )}
              <div className="min-w-0 flex-1">
                <p className={cn("text-sm font-medium", step.done && "line-through")}>{step.label}</p>
                {!step.done && (
                  <p className="truncate text-xs text-muted-foreground">{step.hint}</p>
                )}
              </div>
              {!step.done && (
                <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-brand opacity-0 transition-opacity group-hover:opacity-100">
                  {step.cta} <ArrowRight className="size-3.5" />
                </span>
              )}
            </Link>
          </li>
        ))}
      </ol>

      <p className="mt-4 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Sparkles className="size-3.5 text-brand" />
        Want the full tour now? Hit <span className="font-medium text-foreground">&ldquo;Show all features&rdquo;</span> in the sidebar.
      </p>
    </Card>
  );
}

function ProgressRing({ pct }: { pct: number }) {
  const r = 14;
  const c = 2 * Math.PI * r;
  const dash = (pct / 100) * c;
  return (
    <div className="relative flex size-10 shrink-0 items-center justify-center">
      <svg viewBox="0 0 36 36" className="size-10 -rotate-90">
        <circle cx="18" cy="18" r={r} fill="none" stroke="hsl(var(--muted))" strokeWidth="4" />
        <circle
          cx="18"
          cy="18"
          r={r}
          fill="none"
          stroke="hsl(var(--brand))"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c}`}
          className="transition-all duration-700"
        />
      </svg>
      <span className="absolute font-mono text-[10px] font-bold text-brand">{pct}</span>
    </div>
  );
}

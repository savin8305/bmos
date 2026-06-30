"use client";

import { useState } from "react";
import { Check, Loader2, Sparkles, CreditCard } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionCard } from "@/components/ui/SectionCard";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/auth/useAuth";
import { PLANS, PLAN_ORDER, planInfo, type PlanId } from "@/lib/plans";
import { formatINR } from "@/lib/invoices";
import { cn } from "@/lib/utils";

function priceLabel(price: number): string {
  if (price === 0) return "Free";
  if (price < 0) return "Custom";
  return `${formatINR(price)}/mo`;
}

export default function BillingPage() {
  const { me, plan, mutate } = useAuth();
  const current = (plan ?? "trial") as PlanId;
  const [busy, setBusy] = useState<PlanId | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function change(to: PlanId) {
    if (to === current || busy) return;
    setBusy(to);
    setError(null);
    setMsg(null);
    try {
      const res = await fetch("/api/billing/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: to }),
      });
      const b = await res.json();
      if (!res.ok) throw new Error(b.error || "Could not change plan.");
      setMsg(`You're now on ${planInfo(to).name}.`);
      await mutate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not change plan.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="min-h-full">
      <PageHeader
        title="Billing & Plan"
        subtitle="Your plan controls which features are unlocked across the OS."
      />

      <div className="space-y-5 p-6 md:p-8">
        {/* Current plan */}
        <SectionCard>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Current plan</p>
              <p className="mt-1 text-2xl font-bold tracking-tight">{planInfo(current).name}</p>
              <p className="text-sm text-muted-foreground">{planInfo(current).tagline}</p>
              {me?.business?.trialEndsAt && current === "trial" && (
                <p className="mt-1 text-xs text-warning">
                  Trial ends {new Date(me.business.trialEndsAt).toLocaleDateString()}
                </p>
              )}
            </div>
            <div className="flex size-12 items-center justify-center rounded-xl bg-brand/10 text-brand">
              <CreditCard className="size-6" />
            </div>
          </div>
        </SectionCard>

        {msg && (
          <div className="rounded-lg border border-success/30 bg-success/10 px-4 py-2 text-sm text-success">{msg}</div>
        )}
        {error && (
          <div className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-2 text-sm text-danger">{error}</div>
        )}

        {/* Plan grid */}
        <div className="grid gap-4 lg:grid-cols-4">
          {PLANS.map((p) => {
            const isCurrent = p.id === current;
            const isUpgrade = PLAN_ORDER[p.id] > PLAN_ORDER[current];
            return (
              <div
                key={p.id}
                className={cn(
                  "flex flex-col rounded-2xl border p-5",
                  isCurrent ? "border-brand bg-brand/5 ring-1 ring-brand/30" : "border-border bg-card",
                )}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold">{p.name}</h3>
                  {isCurrent && (
                    <span className="rounded-full bg-brand px-2 py-0.5 text-[10px] font-semibold text-white">Current</span>
                  )}
                </div>
                <p className="mt-1 font-mono text-xl font-bold">{priceLabel(p.priceMonthly)}</p>
                <p className="mt-1 text-xs text-muted-foreground">{p.tagline}</p>
                <ul className="mt-3 flex-1 space-y-1.5">
                  {p.highlights.map((h, i) => (
                    <li key={i} className="flex items-start gap-1.5 text-xs text-foreground/85">
                      <Check className="mt-0.5 size-3 shrink-0 text-success" />
                      {h}
                    </li>
                  ))}
                </ul>
                <Button
                  onClick={() => change(p.id)}
                  disabled={isCurrent || busy === p.id || p.id === "enterprise"}
                  variant={isUpgrade ? "default" : "outline"}
                  className="mt-4 w-full"
                >
                  {busy === p.id && <Loader2 className="mr-2 size-4 animate-spin" />}
                  {isCurrent
                    ? "Current plan"
                    : p.id === "enterprise"
                      ? "Contact sales"
                      : isUpgrade
                        ? `Upgrade to ${p.name}`
                        : `Switch to ${p.name}`}
                </Button>
              </div>
            );
          })}
        </div>

        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Sparkles className="size-3.5 text-brand" />
          Plan changes apply instantly. Secure card payments via Stripe are coming soon — until then,
          switching is enabled for evaluation.
        </p>
      </div>
    </div>
  );
}

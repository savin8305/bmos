"use client";

import { useState } from "react";
import { Building2, Percent, Wrench, ArrowRight, Check } from "lucide-react";
import { MarketingShell } from "@/components/marketing/MarketingShell";

const inr = (n: number) => "₹" + n.toLocaleString("en-IN");

const BENEFITS = [
  { icon: Building2, title: "Your brand, your clients", body: "Full white-label. Your logo, your domain — BizMemory disappears into the background." },
  { icon: Percent, title: "20% recurring commission", body: "Earn on every active subscription, every month, for as long as your client stays." },
  { icon: Wrench, title: "Zero maintenance", body: "We run the infrastructure, the AI, and the updates. You sell and support the relationship." },
];

const STEPS = ["Apply", "Get approved", "Start selling"];

const PLAN_PRICE: Record<string, number> = { Starter: 2999, Pro: 7999 };

export default function PartnersPage() {
  const [clients, setClients] = useState(20);
  const [plan, setPlan] = useState<"Starter" | "Pro">("Pro");
  const [sent, setSent] = useState(false);

  const monthly = Math.round(clients * PLAN_PRICE[plan] * 0.2);

  return (
    <MarketingShell>
      <section className="bg-gradient-to-b from-brand/[0.06] to-background">
        <div className="mx-auto max-w-3xl px-5 py-16 text-center md:py-20">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground">
            Partner Program
          </span>
          <h1 className="mt-6 text-4xl font-bold tracking-tight md:text-5xl">
            Sell AI-powered business intelligence under your own brand.
          </h1>
          <p className="mt-4 text-muted-foreground">
            Earn 20% recurring commission. Full white-label. Zero infrastructure work.
          </p>
        </div>
      </section>

      {/* Benefits */}
      <section className="mx-auto max-w-6xl px-5 py-16">
        <div className="grid gap-5 md:grid-cols-3">
          {BENEFITS.map((b) => (
            <div key={b.title} className="rounded-xl border border-border bg-card p-6">
              <div className="flex size-10 items-center justify-center rounded-lg bg-brand/15 text-brand">
                <b.icon className="size-5" />
              </div>
              <h3 className="mt-4 font-semibold">{b.title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{b.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Steps */}
      <section className="border-y border-border bg-muted/30">
        <div className="mx-auto max-w-3xl px-5 py-14">
          <div className="flex flex-col items-center gap-6 sm:flex-row sm:justify-between">
            {STEPS.map((s, i) => (
              <div key={s} className="flex items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-full bg-brand font-mono text-sm font-semibold text-brand-foreground">
                  {i + 1}
                </span>
                <span className="font-medium">{s}</span>
                {i < STEPS.length - 1 && <ArrowRight className="hidden size-4 text-muted-foreground sm:block" />}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Calculator + Apply */}
      <section className="mx-auto max-w-6xl px-5 py-16">
        <div className="grid gap-8 lg:grid-cols-2">
          {/* Calculator */}
          <div className="rounded-2xl border border-border bg-card p-6">
            <h3 className="text-lg font-semibold">Estimate your commission</h3>
            <p className="mt-1 text-sm text-muted-foreground">Recurring, every month, at 20%.</p>

            <div className="mt-6">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Clients</span>
                <span className="font-mono font-semibold">{clients}</span>
              </div>
              <input
                type="range"
                min={5}
                max={100}
                value={clients}
                onChange={(e) => setClients(Number(e.target.value))}
                className="mt-2 w-full accent-[hsl(var(--brand))]"
                aria-label="Number of clients"
              />
            </div>

            <div className="mt-5">
              <span className="text-sm text-muted-foreground">Plan</span>
              <div className="mt-2 inline-flex rounded-lg border border-border p-0.5">
                {(["Starter", "Pro"] as const).map((p) => (
                  <button
                    key={p}
                    onClick={() => setPlan(p)}
                    className={
                      "rounded-md px-4 py-1.5 text-sm font-medium transition-colors " +
                      (plan === p ? "bg-brand text-brand-foreground" : "text-muted-foreground hover:text-foreground")
                    }
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6 rounded-xl bg-brand/10 p-5 text-center">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Your monthly commission</p>
              <p className="mt-1 font-mono text-4xl font-bold text-brand">{inr(monthly)}</p>
              <p className="mt-1 text-xs text-muted-foreground">{inr(monthly * 12)} / year recurring</p>
            </div>
          </div>

          {/* Apply form */}
          <div className="rounded-2xl border border-border bg-card p-6">
            <h3 className="text-lg font-semibold">Apply to partner</h3>
            <p className="mt-1 text-sm text-muted-foreground">We review applications within 2 business days.</p>

            {sent ? (
              <div className="mt-8 flex flex-col items-center gap-3 rounded-xl bg-success/10 p-8 text-center">
                <div className="flex size-12 items-center justify-center rounded-full bg-success/20 text-success">
                  <Check className="size-6" />
                </div>
                <p className="font-medium">Application received</p>
                <p className="text-sm text-muted-foreground">We&apos;ll be in touch shortly. Thank you for your interest!</p>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSent(true);
                }}
                className="mt-5 space-y-3"
              >
                <Field label="Name" placeholder="Your name" required />
                <Field label="Email" type="email" placeholder="you@company.com" required />
                <Field label="Company" placeholder="Your company" />
                <Field label="Expected clients" type="number" placeholder="e.g. 20" />
                <div>
                  <label className="text-sm font-medium">Message</label>
                  <textarea
                    rows={3}
                    placeholder="Tell us about your client base…"
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand/40"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-brand-foreground transition-opacity hover:opacity-90"
                >
                  Submit application
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </MarketingShell>
  );
}

function Field({
  label,
  type = "text",
  placeholder,
  required,
}: {
  label: string;
  type?: string;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <div>
      <label className="text-sm font-medium">
        {label} {required && <span className="text-danger">*</span>}
      </label>
      <input
        type={type}
        required={required}
        placeholder={placeholder}
        className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand/40"
      />
    </div>
  );
}

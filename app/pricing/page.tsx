"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ChevronDown } from "lucide-react";
import { MarketingShell } from "@/components/marketing/MarketingShell";
import { cn } from "@/lib/utils";

interface Plan {
  name: string;
  monthly: number | null; // null = custom
  blurb: string;
  cta: { label: string; href: string };
  featured?: boolean;
  badge?: string;
  features: string[];
}

const PLANS: Plan[] = [
  {
    name: "Trial",
    monthly: 0,
    blurb: "Kick the tyres for 14 days.",
    cta: { label: "Start free", href: "/onboarding" },
    features: ["1 user", "100 commitments", "Manual input", "Basic dashboard"],
  },
  {
    name: "Starter",
    monthly: 2999,
    blurb: "For small teams getting organized.",
    cta: { label: "Start free trial", href: "/onboarding" },
    featured: true,
    badge: "Most popular",
    features: ["3 users", "Unlimited commitments", "Gmail + WhatsApp", "AI Chief of Staff"],
  },
  {
    name: "Pro",
    monthly: 7999,
    blurb: "For growing businesses.",
    cta: { label: "Start free trial", href: "/onboarding" },
    features: ["10 users", "All integrations (Zoom/Slack/Zoho/Tally)", "Action Agents", "Client Portal"],
  },
  {
    name: "Enterprise",
    monthly: null,
    blurb: "For scale and compliance.",
    cta: { label: "Talk to us", href: "/partners" },
    features: ["Unlimited users", "Salesforce", "White-label", "Dedicated support + SLA"],
  },
];

const FAQ: { q: string; a: string }[] = [
  { q: "Do I need a credit card to start?", a: "No. The 14-day trial needs only an email — you can extract real commitments before you ever pay." },
  { q: "Which channels can BizMemory read?", a: "Gmail, WhatsApp (chat export), Slack, and meeting notes today, with Zoom, Zoho, Tally and Salesforce on Pro and above." },
  { q: "Is my data private?", a: "Yes. Raw email/chat content is never logged in production paths, OAuth tokens live only in your database, and every AI action is auditable." },
  { q: "Can I change plans later?", a: "Anytime. Upgrades apply immediately and downgrades take effect at the next billing cycle." },
  { q: "Do you support Hindi and ₹?", a: "BizMemory is built for Indian businesses — rupee amounts, WhatsApp-first workflows, and Hindi support across the i18n layer." },
  { q: "What happens to my data if I cancel?", a: "You can export everything to CSV at any time, and request deletion of all data from Settings." },
];

const inr = (n: number) => "₹" + n.toLocaleString("en-IN");

export default function PricingPage() {
  const [annual, setAnnual] = useState(true);

  return (
    <MarketingShell>
      <section className="bg-gradient-to-b from-brand/[0.06] to-background">
        <div className="mx-auto max-w-6xl px-5 py-16 text-center md:py-20">
          <h1 className="text-4xl font-bold tracking-tight md:text-5xl">Simple pricing, serious leverage.</h1>
          <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
            Start free. Upgrade when BizMemory is running your business better than a spreadsheet ever could.
          </p>

          {/* Toggle */}
          <div className="mt-8 inline-flex items-center gap-1 rounded-full border border-border bg-card p-1 text-sm">
            <button
              onClick={() => setAnnual(false)}
              className={cn("rounded-full px-4 py-1.5 font-medium transition-colors", !annual ? "bg-brand text-brand-foreground" : "text-muted-foreground")}
            >
              Monthly
            </button>
            <button
              onClick={() => setAnnual(true)}
              className={cn("rounded-full px-4 py-1.5 font-medium transition-colors", annual ? "bg-brand text-brand-foreground" : "text-muted-foreground")}
            >
              Annual <span className={cn("text-xs", annual ? "text-brand-foreground/80" : "text-success")}>Save 2 months</span>
            </button>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-20">
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {PLANS.map((p) => {
            const perMonth =
              p.monthly === null ? null : annual ? Math.round((p.monthly * 10) / 12) : p.monthly;
            return (
              <div
                key={p.name}
                className={cn(
                  "flex flex-col rounded-2xl border bg-card p-6",
                  p.featured ? "border-brand shadow-lg ring-1 ring-brand/30" : "border-border",
                )}
              >
                {p.badge && (
                  <span className="mb-3 inline-block w-fit rounded-full bg-brand/15 px-2.5 py-0.5 text-xs font-medium text-brand">
                    {p.badge}
                  </span>
                )}
                <h3 className="font-semibold">{p.name}</h3>
                <p className="mt-1 text-xs text-muted-foreground">{p.blurb}</p>
                <div className="mt-4 flex items-end gap-1">
                  {perMonth === null ? (
                    <span className="font-mono text-3xl font-bold">Custom</span>
                  ) : perMonth === 0 ? (
                    <span className="font-mono text-3xl font-bold">Free</span>
                  ) : (
                    <>
                      <span className="font-mono text-3xl font-bold">{inr(perMonth)}</span>
                      <span className="pb-1 text-sm text-muted-foreground">/mo</span>
                    </>
                  )}
                </div>
                {annual && perMonth !== null && perMonth > 0 && (
                  <p className="mt-1 text-[11px] text-muted-foreground">billed annually</p>
                )}
                <Link
                  href={p.cta.href}
                  className={cn(
                    "mt-5 rounded-lg px-4 py-2.5 text-center text-sm font-medium transition-colors",
                    p.featured
                      ? "bg-brand text-brand-foreground hover:opacity-90"
                      : "border border-border hover:bg-muted",
                  )}
                >
                  {p.cta.label}
                </Link>
                <ul className="mt-6 space-y-2.5 text-sm">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-success" />
                      <span className="text-foreground/90">{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        {/* FAQ */}
        <div className="mx-auto mt-20 max-w-3xl">
          <h2 className="text-center text-2xl font-bold tracking-tight">Frequently asked</h2>
          <div className="mt-8 divide-y divide-border overflow-hidden rounded-xl border border-border">
            {FAQ.map((item) => (
              <FaqRow key={item.q} q={item.q} a={item.a} />
            ))}
          </div>
        </div>
      </section>
    </MarketingShell>
  );
}

function FaqRow({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left text-sm font-medium hover:bg-muted/40"
      >
        {q}
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      {open && <p className="px-5 pb-4 text-sm text-muted-foreground">{a}</p>}
    </div>
  );
}

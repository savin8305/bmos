"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BrainCircuit,
  Check,
  ClipboardList,
  HeartPulse,
  Network,
  Banknote,
  Users,
  IndianRupee,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The marketing centerpiece: for every real pain an Indian SME founder feels, show
 * the problem, a concrete costed example, and exactly how BizMemory solves it.
 * Interactive — pick a pain on the left, the story + fix animates in on the right.
 */

interface Pain {
  id: string;
  icon: typeof AlertTriangle;
  short: string; // left-rail label
  oneLine: string; // left-rail sub
  problem: string;
  example: string;
  cost: string; // the ₹/impact chip on the example
  solution: string;
  outcome: string; // the green "result" chip
  features: { label: string; href: string }[];
}

const PAINS: Pain[] = [
  {
    id: "forgotten",
    icon: ClipboardList,
    short: "Forgotten promises",
    oneLine: "A commitment made on a call vanishes",
    problem:
      "A promise made on a call or WhatsApp lives only in someone's memory. When it slips, you find out only after the client is already upset.",
    example:
      "On a Tuesday call your team lead tells Acme they'll send a revised quote “by Friday.” Nobody writes it down. Friday passes. The next week, Acme signs with a competitor.",
    cost: "₹3.2L deal lost — over one forgotten line",
    solution:
      "BizMemory reads that call, email or chat and auto-extracts the promise — owner, client and deadline — the moment it's made. It surfaces on the dashboard and nudges you before the deadline, not after.",
    outcome: "0 promises slip through the cracks",
    features: [
      { label: "Commitment Tracker", href: "/services" },
      { label: "AI extraction", href: "/services" },
    ],
  },
  {
    id: "founder",
    icon: BrainCircuit,
    short: "It's all in your head",
    oneLine: "You are the bottleneck",
    problem:
      "Every follow-up and every “what did we decide?” routes through you — because only you remember it all. The business can't move faster than your memory.",
    example:
      "You take a 3-day break. Two deliverables stall, a client emails twice with no reply, and a vendor payment is missed — because the context never left your head.",
    cost: "The business stops when you do",
    solution:
      "BizMemory becomes your business's shared memory. Anyone can see who owns what, what's due, and what was decided — so the company keeps running even when you step away.",
    outcome: "Step away without it breaking",
    features: [
      { label: "AI Chief of Staff", href: "/services" },
      { label: "Knowledge Graph", href: "/services" },
    ],
  },
  {
    id: "churn",
    icon: HeartPulse,
    short: "Clients go cold silently",
    oneLine: "You see it only after they leave",
    problem:
      "By the time a client complains, they've already half-left. The warning signs were there for weeks — you just had no way to see them.",
    example:
      "A loyal client's replies get slower, the tone cools, the last invoice sits unpaid. Three weeks later they “pause the engagement.” You never saw it building.",
    cost: "A recurring account, gone for good",
    solution:
      "BizMemory tracks relationship warmth and tone across every touch and flags a cooling account weeks early — with the exact reason and the next move to make.",
    outcome: "Churn caught 2–3 weeks early",
    features: [
      { label: "Predictions", href: "/services" },
      { label: "Tone Radar", href: "/services" },
    ],
  },
  {
    id: "scattered",
    icon: Network,
    short: "Work scattered across apps",
    oneLine: "Five tools, no single truth",
    problem:
      "Gmail, WhatsApp, Slack, calls and meetings — the truth of your business is smeared across tools that don't talk to each other.",
    example:
      "A decision is made on Slack, the deliverable is promised on WhatsApp, and the invoice is in email. No single place tells you the whole story of that one client.",
    cost: "Hours wasted reconstructing context",
    solution:
      "BizMemory connects every channel into one brain. One client, one timeline — every promise, message and document woven together automatically.",
    outcome: "5 channels → 1 brain",
    features: [
      { label: "Integrations", href: "/solutions" },
      { label: "Knowledge Graph", href: "/services" },
    ],
  },
  {
    id: "cash",
    icon: Banknote,
    short: "Cash surprises",
    oneLine: "You learn too late to act",
    problem:
      "You find out about a cash crunch when the bank balance drops — not while you could still do something about it.",
    example:
      "Three big invoices quietly go overdue while two vendor payments come due. The squeeze lands at month-end, and now you're chasing money instead of running the business.",
    cost: "An avoidable cash crunch",
    solution:
      "BizMemory projects money in and out from your real invoices and commitments, and warns you weeks before a crunch — with exactly who to chase first.",
    outcome: "See your runway weeks ahead",
    features: [
      { label: "Cashflow", href: "/services" },
      { label: "Predictions", href: "/services" },
    ],
  },
  {
    id: "accountability",
    icon: Users,
    short: "No accountability",
    oneLine: "Deadlines slip, nobody owns it",
    problem:
      "Who owns what, due when? Without a system, deadlines quietly slip and nobody is quite responsible.",
    example:
      "Two team members each assume the other is handling the new client's onboarding. It doesn't happen. The client's first impression of you is silence.",
    cost: "Trust lost on day one",
    solution:
      "Every commitment gets a clear owner, deadline and status — auto-tracked, with overdue items surfacing themselves. Accountability without you having to nag.",
    outcome: "Everyone knows what they own",
    features: [
      { label: "Commitment Tracker", href: "/services" },
      { label: "Team Load", href: "/services" },
    ],
  },
];

export function PainSolution() {
  const [active, setActive] = useState(0);
  const pain = PAINS[active];

  return (
    <section id="why" className="border-t border-border bg-muted/30">
      <div className="mx-auto max-w-6xl px-5 py-20 md:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-semibold uppercase tracking-wider text-brand">
            The real cost of forgetting
          </span>
          <h2 className="mt-2 text-3xl font-bold tracking-tight md:text-4xl">
            Every pain a growing business feels — and how we end it.
          </h2>
          <p className="mt-3 text-muted-foreground">
            Pick what hurts. See the real story, and exactly how BizMemory fixes it.
          </p>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-[340px_1fr]">
          {/* Pain selector */}
          <div className="flex gap-3 overflow-x-auto pb-2 lg:flex-col lg:gap-2 lg:overflow-visible lg:pb-0">
            {PAINS.map((p, i) => {
              const Icon = p.icon;
              const selected = i === active;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActive(i)}
                  className={cn(
                    "group flex min-w-[230px] items-start gap-3 rounded-2xl border p-4 text-left transition-all lg:min-w-0",
                    selected
                      ? "border-brand bg-card shadow-lg shadow-brand/5 ring-1 ring-brand/20"
                      : "border-border bg-card/60 hover:border-brand/40 hover:bg-card",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors",
                      selected
                        ? "bg-brand text-brand-foreground"
                        : "bg-brand/10 text-brand group-hover:bg-brand/20",
                    )}
                  >
                    <Icon className="size-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{p.short}</span>
                    <span className="block text-xs text-muted-foreground">{p.oneLine}</span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Detail panel */}
          <div key={pain.id} className="anim-fade-up">
            <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-xl">
              {/* header */}
              <div className="flex items-center gap-3 border-b border-border bg-gradient-to-r from-brand/[0.06] to-transparent px-6 py-5">
                <span className="flex size-11 items-center justify-center rounded-xl bg-brand/15 text-brand">
                  <pain.icon className="size-5" />
                </span>
                <div>
                  <p className="text-lg font-bold tracking-tight">{pain.short}</p>
                  <p className="text-sm text-muted-foreground">{pain.problem}</p>
                </div>
              </div>

              {/* before / after */}
              <div className="grid gap-px bg-border md:grid-cols-2">
                {/* the cost */}
                <div className="bg-card p-6">
                  <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-danger">
                    <AlertTriangle className="size-4" /> Without BizMemory
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-foreground/90">{pain.example}</p>
                  <div className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-danger/10 px-3 py-1.5 text-xs font-semibold text-danger">
                    <IndianRupee className="size-3.5" />
                    {pain.cost}
                  </div>
                </div>

                {/* the fix */}
                <div className="bg-card p-6">
                  <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-success">
                    <Sparkles className="size-4" /> With BizMemory
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-foreground/90">{pain.solution}</p>
                  <div className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-success/10 px-3 py-1.5 text-xs font-semibold text-success">
                    <Check className="size-3.5" />
                    {pain.outcome}
                  </div>
                </div>
              </div>

              {/* footer: features */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/30 px-6 py-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-muted-foreground">Powered by</span>
                  {pain.features.map((f) => (
                    <Link
                      key={f.label}
                      href={f.href}
                      className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-medium transition-colors hover:border-brand/40 hover:text-brand"
                    >
                      {f.label}
                    </Link>
                  ))}
                </div>
                <Link
                  href="/signup"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline"
                >
                  Fix this for my business <ArrowRight className="size-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

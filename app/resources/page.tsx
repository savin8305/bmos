"use client";

import { useState } from "react";
import Link from "next/link";
import { BookOpen, PlayCircle, FileText, Lightbulb, ChevronDown } from "lucide-react";
import { MarketingShell } from "@/components/marketing/MarketingShell";
import { MarketingHero, Section, FeatureCard, CTABand } from "@/components/marketing/sections";
import { Reveal } from "@/components/marketing/Reveal";
import { cn } from "@/lib/utils";

const GUIDES = [
  { icon: <PlayCircle className="size-5" />, title: "Quickstart", desc: "From signup to your first tracked commitment in under 5 minutes." },
  { icon: <BookOpen className="size-5" />, title: "Capture playbook", desc: "How to wire Gmail, Slack, WhatsApp and calls so nothing is missed." },
  { icon: <Lightbulb className="size-5" />, title: "Intelligence guide", desc: "Reading predictions, relationship warmth, cashflow and tone signals." },
  { icon: <FileText className="size-5" />, title: "Admin & governance", desc: "Approvals, audit trail, plans and team roles explained." },
];

const FAQ = [
  { q: "Do I need to record calls to get value?", a: "No. Paste a transcript or a 2-line summary and the OS extracts commitments, sentiment and objections. Recordings and platform integrations are optional add-ons." },
  { q: "Does it work without an AI key?", a: "Yes — the app and manual entry work fully. AI features (extraction, summaries, predictions) light up the moment a provider key is configured, and degrade gracefully otherwise." },
  { q: "Is it built for India?", a: "Yes. INR, WhatsApp-first workflows, Hinglish understanding, and a founder-as-buyer experience — not a US-enterprise tool retrofitted." },
  { q: "How is my data protected?", a: "Hardened auth, signed sessions, signed webhooks, a full audit trail, no raw-content logging, and one-click export. See our Security page." },
  { q: "Can I try it before paying?", a: "Yes — a 14-day full-access trial, plus a one-click live demo with sample data right from the sign-in page." },
];

export default function ResourcesPage() {
  return (
    <MarketingShell>
      <MarketingHero
        eyebrow="Resources"
        title="Everything you need to"
        highlight="get value fast."
        subtitle="Guides, answers, and a live demo — so your team is productive on day one."
        primary={{ label: "Try the live demo", href: "/login" }}
        secondary={{ label: "Start free", href: "/signup" }}
      />

      <Section eyebrow="Guides" title="Start here">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {GUIDES.map((g, i) => (
            <FeatureCard key={g.title} icon={g.icon} title={g.title} desc={g.desc} delay={(i % 4) * 80} />
          ))}
        </div>
      </Section>

      <Section eyebrow="FAQ" title="Common questions">
        <div className="mx-auto max-w-3xl space-y-2">
          {FAQ.map((f, i) => (
            <FaqItem key={i} q={f.q} a={f.a} />
          ))}
        </div>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          Still curious? <Link href="/contact" className="text-brand hover:underline">Talk to our team.</Link>
        </p>
      </Section>

      <CTABand />
    </MarketingShell>
  );
}

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Reveal>
      <div className="rounded-xl border border-border bg-card">
        <button
          onClick={() => setOpen((o) => !o)}
          className="flex w-full items-center justify-between gap-3 p-4 text-left"
        >
          <span className="font-medium">{q}</span>
          <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
        </button>
        {open && <p className="px-4 pb-4 text-sm leading-relaxed text-muted-foreground">{a}</p>}
      </div>
    </Reveal>
  );
}

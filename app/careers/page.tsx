import Link from "next/link";
import { Rocket, Globe, Heart, GraduationCap, ArrowRight } from "lucide-react";
import { MarketingShell } from "@/components/marketing/MarketingShell";
import { MarketingHero, Section, FeatureCard, CTABand } from "@/components/marketing/sections";
import { Reveal } from "@/components/marketing/Reveal";

export const metadata = { title: "Careers — BizMemory" };

const ROLES = [
  { title: "Founding Full-Stack Engineer", team: "Engineering", type: "Remote · India" },
  { title: "Applied AI Engineer (LLM)", team: "Engineering", type: "Remote · India" },
  { title: "Product Designer", team: "Design", type: "Remote · India" },
  { title: "Founding Account Executive", team: "Go-to-market", type: "Bengaluru / Remote" },
  { title: "Customer Success Lead", team: "Success", type: "Remote · India" },
];

export default function CareersPage() {
  return (
    <MarketingShell>
      <MarketingHero
        eyebrow="Careers"
        title="Help us give every business"
        highlight="a memory."
        subtitle="We're a small team building the operating system for India's millions of founder-led businesses. High ownership, real impact, AI at the core."
        primary={{ label: "See open roles", href: "#roles" }}
        secondary={{ label: "About us", href: "/about" }}
      />

      <Section eyebrow="Life here" title="Why join">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <FeatureCard icon={<Rocket className="size-5" />} title="Founder-level ownership" desc="Small team, huge surface area. Ship things that thousands of businesses feel." />
          <FeatureCard icon={<Globe className="size-5" />} title="Remote-first" desc="Work from anywhere in India. Async by default, outcomes over hours." delay={80} />
          <FeatureCard icon={<GraduationCap className="size-5" />} title="Learn fast" desc="Work at the frontier of applied AI, product, and go-to-market." delay={160} />
          <FeatureCard icon={<Heart className="size-5" />} title="Real impact" desc="Help founders stop dropping promises — work that genuinely matters." delay={240} />
        </div>
      </Section>

      <Section id="roles" eyebrow="Open roles" title="Come build with us">
        <div className="mx-auto max-w-3xl space-y-3">
          {ROLES.map((r, i) => (
            <Reveal key={r.title} delay={i * 60}>
              <Link
                href="/contact"
                className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:border-brand/40"
              >
                <div>
                  <p className="font-medium">{r.title}</p>
                  <p className="text-sm text-muted-foreground">{r.team} · {r.type}</p>
                </div>
                <span className="inline-flex items-center gap-1 text-sm font-medium text-brand">
                  Apply <ArrowRight className="size-4" />
                </span>
              </Link>
            </Reveal>
          ))}
        </div>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          Don&apos;t see your role? <Link href="/contact" className="text-brand hover:underline">Tell us why we should hire you.</Link>
        </p>
      </Section>

      <CTABand title="Build the memory layer for business." subtitle="Or try the product first — start free in minutes." />
    </MarketingShell>
  );
}

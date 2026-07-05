import { Brain, Target, HeartHandshake, ShieldCheck } from "lucide-react";
import { MarketingShell } from "@/components/marketing/MarketingShell";
import { MarketingHero, Section, FeatureCard, CTABand, StatRow } from "@/components/marketing/sections";
import { Reveal } from "@/components/marketing/Reveal";
import { BusinessGraphDemo } from "@/components/marketing/BusinessGraphDemo";

export const metadata = { title: "About — BizMemory" };

export default function AboutPage() {
  return (
    <MarketingShell>
      <MarketingHero
        eyebrow="Our story"
        title="We're building the memory layer for"
        highlight="every business."
        subtitle="Founders run their company in their head and in WhatsApp. We turn that scattered exhaust into one accountable system that never forgets a promise — built for India's SMEs, not US enterprise."
        primary={{ label: "Start free trial", href: "/signup" }}
        secondary={{ label: "See the demo", href: "/login" }}
      />

      <Section eyebrow="Why we exist" title="Promises are the real currency of business" subtitle="And they slip every single day — quietly, expensively.">
        <Reveal className="mx-auto max-w-3xl text-center text-lg leading-relaxed text-muted-foreground">
          A commitment made on a sales call, a deadline agreed in a meeting, an invoice that needs a
          nudge — these live in people&apos;s heads until they fall through. Big enterprises buy
          ten tools to track them. We believe a 5–50 person business deserves one brain that does it
          all, in their language, on their phone.
        </Reveal>
      </Section>

      <Section className="rounded-3xl bg-muted/30">
        <StatRow
          stats={[
            { value: "63M+", label: "Indian MSMEs we can serve" },
            { value: "18", label: "Intelligence modules shipped" },
            { value: "0", label: "Spreadsheets you'll need" },
            { value: "₹0", label: "To start" },
          ]}
        />
      </Section>

      <Section
        eyebrow="The idea"
        title="One brain for your whole company"
        subtitle="Not another app to check. A single memory that holds every person, client, project and promise — and shows you exactly where the risk is. Click a node to explore."
      >
        <Reveal delay={120}>
          <BusinessGraphDemo />
        </Reveal>
      </Section>

      <Section eyebrow="What we believe" title="Our principles">
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          <FeatureCard icon={<Brain className="size-5" />} title="Memory over data-entry" desc="The OS should capture from how you already work — calls, chat, email — not make you type." />
          <FeatureCard icon={<Target className="size-5" />} title="Consequence, not vanity metrics" desc="Don't tell me talk-ratio. Tell me which promise is overdue and what it costs." delay={80} />
          <FeatureCard icon={<HeartHandshake className="size-5" />} title="Built for the founder" desc="One buyer, one brain. No sales-ops team required to get value on day one." delay={160} />
          <FeatureCard icon={<ShieldCheck className="size-5" />} title="Trust by design" desc="Confidence scores, approvals, and an audit trail — AI that earns autonomy, never assumes it." delay={240} />
        </div>
      </Section>

      <CTABand title="Run your business with a memory." />
    </MarketingShell>
  );
}

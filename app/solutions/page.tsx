import { Megaphone, Briefcase, Factory, Truck, HardHat, Handshake } from "lucide-react";
import { MarketingShell } from "@/components/marketing/MarketingShell";
import { MarketingHero, Section, FeatureCard, CTABand } from "@/components/marketing/sections";

export const metadata = { title: "Solutions — BizMemory" };

const SOLUTIONS = [
  { icon: <Megaphone className="size-5" />, title: "Agencies", desc: "Never miss a client deliverable. Track every promise from kickoff calls to delivery, with churn warnings." },
  { icon: <Briefcase className="size-5" />, title: "Consulting & Services", desc: "Turn advisory conversations into tracked actions and protect revenue with relationship health." },
  { icon: <Handshake className="size-5" />, title: "B2B Sales Teams", desc: "Sales call intelligence + deal timelines + rep coaching — the Gong alternative built for India." },
  { icon: <Factory className="size-5" />, title: "Manufacturing", desc: "Material orders, supplier delays, and production commitments tied to client promises." },
  { icon: <Truck className="size-5" />, title: "Logistics", desc: "Fleet, delivery trips, and delay detection connected to the commitments you made to clients." },
  { icon: <HardHat className="size-5" />, title: "Construction", desc: "Site updates over WhatsApp, progress tracking, and weather-impact flags on every project." },
];

export default function SolutionsPage() {
  return (
    <MarketingShell>
      <MarketingHero
        eyebrow="Who it's for"
        title="Built for how"
        highlight="India runs business."
        subtitle="Founder-led teams of 5–50, calling from Android phones, closing deals on WhatsApp, meeting clients face-to-face. One OS that fits all of it."
        primary={{ label: "Start free trial", href: "/signup" }}
        secondary={{ label: "Talk to us", href: "/contact" }}
      />

      <Section eyebrow="By industry" title="Tailored intelligence, one platform" subtitle="Generic by default, with deep modules for the industries that need them.">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {SOLUTIONS.map((s, i) => (
            <FeatureCard key={s.title} icon={s.icon} title={s.title} desc={s.desc} delay={(i % 3) * 80} />
          ))}
        </div>
      </Section>

      <Section className="rounded-3xl bg-muted/30" eyebrow="The difference" title="Not another call tool. A business brain.">
        <div className="mx-auto max-w-3xl space-y-4 text-center text-muted-foreground">
          <p>
            Gong tells you a rep talked 68% of the time. BizMemory tells you that on this call,
            Priya promised a proposal by Thursday, it&apos;s now 2 days overdue, the client has ₹3.2L
            pending, and churn probability just crossed 70%.
          </p>
          <p className="font-medium text-foreground">That&apos;s consequence analysis — not call analysis.</p>
        </div>
      </Section>

      <CTABand title="Find your team's blind spots." />
    </MarketingShell>
  );
}

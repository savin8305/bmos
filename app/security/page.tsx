import { ShieldCheck, Lock, ScrollText, KeyRound, Server, EyeOff } from "lucide-react";
import { MarketingShell } from "@/components/marketing/MarketingShell";
import { MarketingHero, Section, FeatureCard, CTABand } from "@/components/marketing/sections";
import { Reveal } from "@/components/marketing/Reveal";

export const metadata = { title: "Security & Trust — BizMemory" };

export default function SecurityPage() {
  return (
    <MarketingShell>
      <MarketingHero
        eyebrow="Security & trust"
        title="Your business memory,"
        highlight="kept safe."
        subtitle="The OS acts on sensitive conversations, so trust is engineered in — encrypted sessions, human approvals, a full audit trail, and data that stays yours."
      />

      <Section eyebrow="How we protect you" title="Security by design">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <FeatureCard icon={<KeyRound className="size-5" />} title="Hardened authentication" desc="Salted, hashed passwords and signed, expiring sessions verified at the edge on every request." />
          <FeatureCard icon={<ScrollText className="size-5" />} title="Full audit trail" desc="Every change — by a human or an AI agent — is recorded with who, what, when, and why." delay={80} />
          <FeatureCard icon={<ShieldCheck className="size-5" />} title="Human-in-the-loop" desc="AI proposes; you approve. Confidence scoring and an approval inbox gate every consequential action." delay={160} />
          <FeatureCard icon={<EyeOff className="size-5" />} title="No raw-content logging" desc="Sensitive emails and chats are never written to logs in production paths." delay={0} />
          <FeatureCard icon={<Lock className="size-5" />} title="Signed webhooks" desc="Every inbound integration request is signature-verified with replay protection." delay={80} />
          <FeatureCard icon={<Server className="size-5" />} title="Your data, your tenant" desc="Per-business isolation and one-click export — your memory belongs to you." delay={160} />
        </div>
      </Section>

      <Section id="privacy" eyebrow="Privacy" title="What we do with your data">
        <Reveal className="mx-auto max-w-3xl space-y-3 text-muted-foreground">
          <p>We process your communications solely to extract commitments and generate the intelligence you see in the product. We do not sell your data. You can export or delete everything at any time.</p>
          <p>AI features run against your data to produce summaries, predictions and suggestions; outputs are recorded with confidence scores so you always know how sure the system is.</p>
        </Reveal>
      </Section>

      <Section id="terms" eyebrow="Terms" title="Fair, simple terms">
        <Reveal className="mx-auto max-w-3xl space-y-3 text-muted-foreground">
          <p>Use the product to run your business. Don&apos;t abuse it. Cancel anytime. Full terms are provided at signup and on request — written in plain language, not legalese.</p>
          <p className="text-sm">This is a product overview page; formal policy documents are available from <a href="/contact" className="text-brand hover:underline">our team</a>.</p>
        </Reveal>
      </Section>

      <CTABand title="Security you can hand to your board." subtitle="Start free, or talk to us about enterprise governance and compliance." />
    </MarketingShell>
  );
}

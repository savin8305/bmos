import {
  ClipboardCheck,
  PhoneCall,
  TrendingUp,
  HeartPulse,
  Radar,
  Banknote,
  Scale,
  Network,
  Workflow,
  ShieldHalf,
  Video,
  Search,
} from "lucide-react";
import { MarketingShell } from "@/components/marketing/MarketingShell";
import { MarketingHero, Section, FeatureCard, CTABand } from "@/components/marketing/sections";
import { BusinessGraphDemo } from "@/components/marketing/BusinessGraphDemo";
import { Reveal } from "@/components/marketing/Reveal";

export const metadata = { title: "Services — BizMemory" };

const SERVICES = [
  { icon: <ClipboardCheck className="size-5" />, title: "Commitment Tracking", desc: "Every promise from notes, email, chat, calls and meetings — extracted, owned, and tracked to done." },
  { icon: <PhoneCall className="size-5" />, title: "Sales Call Intelligence", desc: "Calls become commitment events: sentiment, objections, deal timelines, and rep coaching." },
  { icon: <TrendingUp className="size-5" />, title: "Predictive Intelligence", desc: "Business health, churn risk, deadline-miss risk, and revenue forecasts — computed live." },
  { icon: <HeartPulse className="size-5" />, title: "Relationship Intelligence", desc: "A warmth score per account that flags clients going cold before they churn." },
  { icon: <Radar className="size-5" />, title: "Tone Radar", desc: "Reads the emotional layer of your communications to catch frustration early." },
  { icon: <Banknote className="size-5" />, title: "Cashflow & Runway", desc: "Probability-weighted collections and a 13-week cash projection with scenarios." },
  { icon: <Scale className="size-5" />, title: "Team Load", desc: "See who's overloaded, where the deadline crunch is, and how to rebalance work." },
  { icon: <Network className="size-5" />, title: "Knowledge Graph", desc: "A NotebookLM-style map of people, clients and projects — chat with any node." },
  { icon: <Workflow className="size-5" />, title: "Agents & Playbooks", desc: "Turn conditions into proposed actions that flow through human approval." },
  { icon: <ShieldHalf className="size-5" />, title: "Governance & Compliance", desc: "Confidence scoring, approvals, and a full audit trail for every AI action." },
  { icon: <Video className="size-5" />, title: "Meeting Intelligence", desc: "Transcripts in, summaries, decisions and tracked commitments out." },
  { icon: <Search className="size-5" />, title: "Recall", desc: "Ask anything across every meeting, message, invoice and commitment — with citations." },
];

export default function ServicesPage() {
  return (
    <MarketingShell>
      <MarketingHero
        eyebrow="What we do"
        title="One OS. Every layer of"
        highlight="business intelligence."
        subtitle="Twelve integrated services that turn the chaos of running a company into a single, accountable, intelligent system."
        primary={{ label: "Start free trial", href: "/signup" }}
        secondary={{ label: "See pricing", href: "/pricing" }}
      />

      <Section eyebrow="Capabilities" title="A complete intelligence stack" subtitle="Most companies stitch ten tools together. This is one brain where the data compounds.">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((s, i) => (
            <FeatureCard key={s.title} icon={s.icon} title={s.title} desc={s.desc} delay={(i % 3) * 80} />
          ))}
        </div>
      </Section>

      <Section
        eyebrow="One connected brain"
        title="Every service feeds the same graph"
        subtitle="These aren't twelve dashboards. Each service writes into one shared memory — so a call, a chat and an invoice all land on the same client. Click a node to see it."
      >
        <Reveal delay={120}>
          <BusinessGraphDemo />
        </Reveal>
      </Section>

      <CTABand title="See it work on your data." subtitle="Connect a channel or paste a transcript — watch commitments appear in seconds." />
    </MarketingShell>
  );
}

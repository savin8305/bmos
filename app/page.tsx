import Link from "next/link";
import {
  ArrowRight,
  Inbox,
  Plug,
  Brain,
  Network,
  Bot,
  Check,
  Sparkles,
  ShieldCheck,
  TrendingUp,
  Zap,
} from "lucide-react";
import { MarketingShell } from "@/components/marketing/MarketingShell";
import { Reveal } from "@/components/marketing/Reveal";
import { PainSolution } from "@/components/marketing/PainSolution";
import { BusinessGraphDemo } from "@/components/marketing/BusinessGraphDemo";
import { cn } from "@/lib/utils";

export const metadata = {
  title: "BizMemory — The AI memory & intelligence layer for your business",
  description:
    "Capture every commitment across Gmail, WhatsApp, Slack and meetings — then predict what's about to break before it does.",
};

export default function LandingPage() {
  return (
    <MarketingShell>
      <Hero />
      <LiveGraphShowcase />
      <TrustStrip />
      <Statement />
      <PainSolution />
      <HowItWorks />
      <Features />
      <StatBand />
      <Testimonials />
      <PricingPreview />
      <FinalCTA />
    </MarketingShell>
  );
}

/* ------------------------------------------------------------------- Hero */

function Hero() {
  return (
    <section className="relative overflow-hidden">
      {/* ambient glow */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute left-1/2 top-[-10%] size-[640px] -translate-x-1/2 rounded-full bg-brand/15 blur-[120px] anim-glow" />
        <div className="absolute right-[5%] top-[30%] size-[360px] rounded-full bg-[#8b5cf6]/10 blur-[100px]" />
      </div>

      <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 md:py-28 lg:grid-cols-2">
        <div className="anim-fade-up">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-3 py-1 text-xs font-medium text-muted-foreground backdrop-blur">
            <Sparkles className="size-3.5 text-brand" /> The Business Memory OS · built for India
          </span>
          <h1 className="mt-6 text-4xl font-bold leading-[1.05] tracking-tight md:text-6xl">
            Never lose a commitment, a client, or a key person{" "}
            <span className="text-gradient-brand">again.</span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground md:text-lg">
            BizMemory captures every promise across Gmail, WhatsApp, Slack and your meetings — then
            predicts what's about to break, and tells you <em className="not-italic text-foreground">before</em> it does.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/signup"
              className="group inline-flex items-center gap-1.5 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-brand-foreground shadow-lg shadow-brand/25 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-brand/30"
            >
              Start free trial
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link
              href="#why"
              className="rounded-xl border border-border bg-card/60 px-5 py-3 text-sm font-semibold backdrop-blur transition-colors hover:bg-muted"
            >
              See how it works
            </Link>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Check className="size-4 text-success" /> Free 14-day trial — no card
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="size-4 text-success" /> Your data, isolated &amp; private by design
            </span>
          </div>
        </div>

        <div className="anim-fade-up [animation-delay:150ms]">
          <NetworkHero />
        </div>
      </div>
    </section>
  );
}

/** Animated knowledge-graph: drawn edges, flowing data, pulsing nodes, floating insights. */
function NetworkHero() {
  const NODES: Record<string, { x: number; y: number; r: number; c: string; d: number }> = {
    hub: { x: 230, y: 190, r: 16, c: "hsl(var(--brand))", d: 0 },
    a: { x: 86, y: 72, r: 9, c: "#0ea5e9", d: 0.4 },
    b: { x: 384, y: 80, r: 9, c: "#10b981", d: 0.8 },
    c: { x: 66, y: 286, r: 8, c: "#8b5cf6", d: 1.2 },
    d: { x: 396, y: 296, r: 9, c: "#f59e0b", d: 0.6 },
    e: { x: 230, y: 42, r: 8, c: "hsl(var(--brand))", d: 1.4 },
    f: { x: 150, y: 326, r: 7, c: "#0ea5e9", d: 1.0 },
    g: { x: 366, y: 196, r: 8, c: "#10b981", d: 0.2 },
    h: { x: 104, y: 172, r: 8, c: "#8b5cf6", d: 1.6 },
  };
  const EDGES: [string, string][] = [
    ["hub", "a"], ["hub", "b"], ["hub", "c"], ["hub", "d"], ["hub", "e"],
    ["hub", "g"], ["hub", "h"], ["a", "e"], ["b", "g"], ["c", "f"], ["d", "g"], ["h", "c"],
  ];

  return (
    <div className="relative mx-auto max-w-md">
      <svg viewBox="0 0 460 380" className="w-full" role="img" aria-label="Live knowledge graph">
        <defs>
          <radialGradient id="hubGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="hsl(var(--brand))" stopOpacity="0.35" />
            <stop offset="100%" stopColor="hsl(var(--brand))" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx={230} cy={190} r={120} fill="url(#hubGlow)" className="anim-glow" />

        {/* edges */}
        {EDGES.map(([from, to], i) => {
          const a = NODES[from];
          const b = NODES[to];
          return (
            <g key={`${from}-${to}`}>
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="hsl(var(--border))" strokeWidth={1.5} />
              <line
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke="hsl(var(--brand))"
                strokeWidth={1.5}
                strokeOpacity={0.7}
                className="svg-edge"
                style={{ animationDelay: `${i * 0.18}s` }}
              />
            </g>
          );
        })}

        {/* nodes */}
        {Object.entries(NODES).map(([id, n]) => (
          <g key={id}>
            <circle cx={n.x} cy={n.y} r={n.r + 5} fill="none" stroke={n.c} strokeOpacity={0.25} strokeWidth={1.5} />
            <circle cx={n.x} cy={n.y} r={n.r} fill={n.c} className="svg-node" style={{ animationDelay: `${n.d}s` }} />
            {id === "hub" && <circle cx={n.x} cy={n.y} r={6} fill="white" fillOpacity={0.9} />}
          </g>
        ))}
      </svg>

      {/* floating insight cards */}
      <InsightPill tone="success" className="left-[-4%] top-[14%]" delay={400}>
        <Check className="size-3.5" /> 5 commitments extracted
      </InsightPill>
      <InsightPill tone="danger" className="right-[-6%] top-[40%]" delay={900}>
        <TrendingUp className="size-3.5" /> Churn risk caught early
      </InsightPill>
      <InsightPill tone="brand" className="bottom-[10%] left-[18%]" delay={1400}>
        <Sparkles className="size-3.5" /> Morning briefing ready
      </InsightPill>
    </div>
  );
}

function InsightPill({
  children,
  tone,
  className,
  delay = 0,
}: {
  children: React.ReactNode;
  tone: "success" | "danger" | "brand";
  className?: string;
  delay?: number;
}) {
  const toneCls =
    tone === "success" ? "text-success" : tone === "danger" ? "text-danger" : "text-brand";
  return (
    <div
      className={cn(
        "absolute anim-float anim-fade-up flex items-center gap-1.5 rounded-xl border border-border bg-card/90 px-3 py-2 text-xs font-medium shadow-lg backdrop-blur",
        toneCls,
        className,
      )}
      style={{ animationDelay: `${delay}ms, ${delay}ms` }}
    >
      {children}
    </div>
  );
}

/* ------------------------------------------------------- Live graph showcase */

function LiveGraphShowcase() {
  return (
    <section className="relative overflow-hidden border-t border-border bg-muted/30">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute left-1/2 top-0 size-[560px] -translate-x-1/2 rounded-full bg-brand/10 blur-[130px]" />
      </div>
      <div className="mx-auto max-w-6xl px-5 py-20 md:py-24">
        <Reveal className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-brand">
            <Network className="size-3.5" /> Live product · try it right here
          </span>
          <h2 className="mt-4 text-3xl font-bold tracking-tight md:text-4xl">
            Your whole business, as a <span className="text-gradient-brand">living graph.</span>
          </h2>
          <p className="mt-3 text-muted-foreground">
            Every client, person, project and promise — connected, and colour-coded by risk. Click any
            node to open its intelligence panel. This is the real interface, running on sample data.
          </p>
        </Reveal>

        <Reveal delay={120} className="mt-12">
          <BusinessGraphDemo />
        </Reveal>

        <Reveal delay={200} className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-xs text-muted-foreground">
          <LegendDot color="#0EA5E9" label="Clients" />
          <LegendDot color="#6366F1" label="People" />
          <LegendDot color="#8B5CF6" label="Projects" />
          <span className="hidden h-4 w-px bg-border sm:block" />
          <LegendRing color="#10B981" label="On track" />
          <LegendRing color="#F59E0B" label="Watch" />
          <LegendRing color="#EF4444" label="Critical" />
        </Reveal>
      </div>
    </section>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="size-2.5 rounded-full" style={{ backgroundColor: color }} />
      {label}
    </span>
  );
}

function LegendRing({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="size-2.5 rounded-full border-2 bg-transparent" style={{ borderColor: color }} />
      {label}
    </span>
  );
}

/* ----------------------------------------------------------- Trust strip */

const INTEGRATIONS = ["Gmail", "WhatsApp", "Slack", "Zoom", "Google Meet", "Zoho", "Tally", "Salesforce"];

function TrustStrip() {
  return (
    <section className="border-y border-border bg-muted/30">
      <div className="mx-auto max-w-6xl px-5 py-8">
        <p className="text-center text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Connects to the tools your business already runs on
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
          {INTEGRATIONS.map((n) => (
            <span key={n} className="text-base font-semibold text-muted-foreground/50 transition-colors hover:text-foreground">
              {n}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------- Statement */

function Statement() {
  return (
    <Section>
      <Reveal className="mx-auto max-w-3xl text-center">
        <p className="text-2xl font-semibold leading-snug tracking-tight md:text-3xl">
          Most software remembers your <span className="text-muted-foreground">data.</span>
          <br />
          BizMemory remembers <span className="text-gradient-brand">how your business actually runs</span> — and
          what it&apos;s about to do next.
        </p>
      </Reveal>
    </Section>
  );
}

/* --------------------------------------------------------- How it works */

const STEPS = [
  { n: "01", icon: Plug, title: "Connect", body: "Link Gmail, WhatsApp, Slack and Zoom in minutes. No migration, no setup project." },
  { n: "02", icon: Brain, title: "Understand", body: "AI reads everything and extracts every commitment, owner and deadline — automatically." },
  { n: "03", icon: Zap, title: "Act & predict", body: "A daily briefing, agents that follow up, and early warnings before things break." },
];

function HowItWorks() {
  return (
    <Section id="how">
      <Reveal>
        <SectionHeading eyebrow="How it works" title="From scattered to in control — in three steps." />
      </Reveal>
      <div className="relative mt-14 grid gap-10 md:grid-cols-3">
        {/* connector line */}
        <div className="pointer-events-none absolute left-0 right-0 top-7 hidden h-px bg-gradient-to-r from-transparent via-border to-transparent md:block" />
        {STEPS.map((s, i) => (
          <Reveal key={s.n} delay={i * 150} className="relative text-center">
            <div className="relative mx-auto flex size-14 items-center justify-center rounded-2xl border border-border bg-card text-brand shadow-sm">
              <s.icon className="size-6" />
              <span className="absolute -right-2 -top-2 flex size-6 items-center justify-center rounded-full bg-brand font-mono text-[10px] font-bold text-brand-foreground">
                {i + 1}
              </span>
            </div>
            <h3 className="mt-5 text-lg font-semibold">{s.title}</h3>
            <p className="mx-auto mt-1.5 max-w-xs text-sm text-muted-foreground">{s.body}</p>
          </Reveal>
        ))}
      </div>
    </Section>
  );
}

/* -------------------------------------------------------------- Features */

const FEATURES = [
  {
    art: "tracker" as const,
    icon: Inbox,
    title: "Commitment Tracker",
    body: "Every promise — by owner, client, deadline and status. Overdue items surface themselves before they cost you a client.",
    points: ["Auto-extracted from every channel", "Owner + deadline + priority", "Overdue auto-detection"],
  },
  {
    art: "briefing" as const,
    icon: Sparkles,
    title: "AI Chief of Staff",
    body: "A daily briefing written for you: what's urgent, who's blocked, what to chase. The whole business in 15 seconds.",
    points: ["Morning briefing", "Today's priorities", "Risk signals, explained"],
  },
  {
    art: "graph" as const,
    icon: Network,
    title: "Knowledge Graph",
    body: "See how people, clients, projects and commitments connect — with live risk you can read at a glance.",
    points: ["People → Clients → Projects", "Live risk rings", "Real-time as data lands"],
  },
  {
    art: "predict" as const,
    icon: Bot,
    title: "Predictive Intelligence",
    body: "Your business's future, projected from its own past — churn signals, deadline risk, and early warnings.",
    points: ["Client churn signatures", "Deadline-miss prediction", "Revenue forecast"],
  },
];

function Features() {
  return (
    <Section id="features" muted>
      <Reveal>
        <SectionHeading eyebrow="The product" title="One brain. The whole picture." />
      </Reveal>
      <div className="mt-14 space-y-20">
        {FEATURES.map((f, i) => (
          <Reveal key={f.title}>
            <div className={cn("grid items-center gap-10 md:grid-cols-2", i % 2 === 1 && "md:[&>*:first-child]:order-2")}>
              <FeatureArt variant={f.art} />
              <div>
                <div className="flex size-11 items-center justify-center rounded-xl bg-brand/10 text-brand">
                  <f.icon className="size-5" />
                </div>
                <h3 className="mt-4 text-2xl font-bold tracking-tight">{f.title}</h3>
                <p className="mt-2 text-muted-foreground">{f.body}</p>
                <ul className="mt-5 space-y-2.5">
                  {f.points.map((p) => (
                    <li key={p} className="flex items-center gap-2.5 text-sm">
                      <span className="flex size-5 items-center justify-center rounded-full bg-success/15 text-success">
                        <Check className="size-3" />
                      </span>
                      {p}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </Reveal>
        ))}
      </div>
    </Section>
  );
}

/** Distinct animated SVG art per feature, framed in browser chrome. */
function FeatureArt({ variant }: { variant: "tracker" | "briefing" | "graph" | "predict" }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xl">
      <div className="flex items-center gap-1.5 border-b border-border bg-muted/50 px-3 py-2.5">
        <span className="size-2.5 rounded-full bg-danger/50" />
        <span className="size-2.5 rounded-full bg-warning/50" />
        <span className="size-2.5 rounded-full bg-success/50" />
      </div>
      <div className="p-5">
        <svg viewBox="0 0 320 180" className="w-full">
          {variant === "tracker" &&
            [0, 1, 2, 3].map((i) => (
              <g key={i} style={{ animationDelay: `${i * 0.15}s` }} className="anim-fade-up">
                <rect x={12} y={14 + i * 40} width={296} height={30} rx={8} fill="hsl(var(--muted))" />
                <circle cx={30} cy={29 + i * 40} r={7} fill="none" stroke={i === 1 ? "hsl(var(--danger))" : "hsl(var(--success))"} strokeWidth={2.5} />
                <rect x={48} y={23 + i * 40} width={150} height={5} rx={2.5} fill="hsl(var(--foreground))" fillOpacity={0.5} />
                <rect x={250} y={23 + i * 40} width={46} height={12} rx={6} fill={i === 1 ? "hsl(var(--danger))" : "hsl(var(--brand))"} fillOpacity={0.18} />
              </g>
            ))}

          {variant === "briefing" && (
            <>
              <rect x={12} y={14} width={120} height={14} rx={7} fill="hsl(var(--brand))" fillOpacity={0.25} />
              {[0, 1, 2, 3, 4].map((i) => (
                <rect
                  key={i}
                  x={12}
                  y={44 + i * 24}
                  width={i === 4 ? 180 : 296}
                  height={8}
                  rx={4}
                  fill="hsl(var(--foreground))"
                  fillOpacity={0.12}
                  className="anim-fade-up"
                  style={{ animationDelay: `${i * 0.12}s` }}
                />
              ))}
              <circle cx={285} cy={28} r={14} fill="hsl(var(--brand))" fillOpacity={0.15} className="anim-glow" />
            </>
          )}

          {variant === "graph" && (
            <>
              {[
                [160, 90, 60, 40], [160, 90, 260, 40], [160, 90, 70, 150], [160, 90, 250, 150],
              ].map(([x1, y1, x2, y2], i) => (
                <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="hsl(var(--brand))" strokeWidth={1.5} className="svg-edge" style={{ animationDelay: `${i * 0.2}s` }} />
              ))}
              {[
                [160, 90, 14, "hsl(var(--brand))"], [60, 40, 8, "#0ea5e9"], [260, 40, 8, "#10b981"],
                [70, 150, 8, "#8b5cf6"], [250, 150, 8, "#f59e0b"],
              ].map(([x, y, r, c], i) => (
                <circle key={i} cx={x} cy={y} r={r} fill={c as string} className="svg-node" style={{ animationDelay: `${i * 0.3}s` }} />
              ))}
            </>
          )}

          {variant === "predict" && (
            <>
              <polyline
                points="12,140 60,120 108,128 156,90 204,96 252,55 300,40"
                fill="none"
                stroke="hsl(var(--brand))"
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="svg-draw"
              />
              <polyline points="252,55 300,40 300,160 252,160" fill="hsl(var(--brand))" fillOpacity={0.08} stroke="none" />
              {[[60, 120], [156, 90], [252, 55]].map(([x, y], i) => (
                <circle key={i} cx={x} cy={y} r={5} fill="hsl(var(--brand))" className="svg-node" style={{ animationDelay: `${i * 0.4}s` }} />
              ))}
              <circle cx={300} cy={40} r={6} fill="hsl(var(--success))" className="svg-node" />
            </>
          )}
        </svg>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------- Stat band */

const STATS = [
  { value: "18", label: "intelligence modules" },
  { value: "5+", label: "channels unified" },
  { value: "14-day", label: "free trial · no card" },
  { value: "8+", label: "LLM providers supported" },
];

function StatBand() {
  return (
    <section className="relative overflow-hidden border-y border-border">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-r from-brand/5 via-transparent to-[#8b5cf6]/5" />
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-8 px-5 py-14 md:grid-cols-4">
        {STATS.map((s, i) => (
          <Reveal key={s.label} delay={i * 100} className="text-center">
            <div className="font-mono text-3xl font-bold tracking-tight md:text-4xl text-gradient-brand">{s.value}</div>
            <div className="mt-1.5 text-xs text-muted-foreground">{s.label}</div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

/* --------------------------------------------------------- Testimonials */

const OUTCOMES = [
  {
    title: "Nothing slips through the cracks",
    body: "Every promise from your calls, chats and email is captured and tracked to done — so a forgotten follow-up never costs you a deal again.",
  },
  {
    title: "WhatsApp becomes accountability",
    body: "Your everyday WhatsApp turns into owned, deadline-bearing commitments — no new tool to learn, no data-entry project.",
  },
  {
    title: "See trouble weeks early",
    body: "Relationship and churn signals warn you before a client goes quiet — with the reason and the next move, while you can still act.",
  },
];

function Testimonials() {
  return (
    <Section>
      <Reveal>
        <SectionHeading eyebrow="Why it matters" title="Run calmer. Look sharper. Lose nothing." />
      </Reveal>
      <div className="mt-12 grid gap-5 md:grid-cols-3">
        {OUTCOMES.map((o, i) => (
          <Reveal key={o.title} delay={i * 120}>
            <div className="flex h-full flex-col rounded-2xl border border-border bg-card p-6 transition-all hover:-translate-y-1 hover:shadow-lg">
              <span className="flex size-10 items-center justify-center rounded-xl bg-brand/10 text-brand">
                <Check className="size-5" />
              </span>
              <h3 className="mt-4 text-base font-semibold">{o.title}</h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{o.body}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </Section>
  );
}

/* ------------------------------------------------------ Pricing preview */

const PLANS = [
  { name: "Starter", price: "₹2,999", note: "3 users · Gmail + WhatsApp · AI Chief of Staff" },
  { name: "Pro", price: "₹7,999", note: "10 users · all integrations · agents · client portal", featured: true },
  { name: "Enterprise", price: "Custom", note: "Unlimited · Salesforce · white-label · SLA" },
];

function PricingPreview() {
  return (
    <Section muted>
      <Reveal>
        <SectionHeading eyebrow="Pricing" title="Priced for ROI, not for show." subtitle="Start free for 14 days. No card required." />
      </Reveal>
      <div className="mt-12 grid gap-5 md:grid-cols-3">
        {PLANS.map((p, i) => (
          <Reveal key={p.name} delay={i * 100}>
            <div
              className={cn(
                "h-full rounded-2xl border bg-card p-6 transition-all hover:-translate-y-1",
                p.featured ? "border-brand shadow-xl shadow-brand/10 ring-1 ring-brand/30" : "border-border hover:shadow-lg",
              )}
            >
              {p.featured && (
                <span className="mb-3 inline-block rounded-full bg-brand px-2.5 py-0.5 text-xs font-medium text-brand-foreground">
                  Most popular
                </span>
              )}
              <p className="font-semibold">{p.name}</p>
              <p className="mt-2 font-mono text-3xl font-bold">
                {p.price}
                {p.price !== "Custom" && <span className="text-sm font-normal text-muted-foreground">/mo</span>}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">{p.note}</p>
            </div>
          </Reveal>
        ))}
      </div>
      <div className="mt-8 text-center">
        <Link href="/pricing" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline">
          See full pricing <ArrowRight className="size-4" />
        </Link>
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------ Final CTA */

function FinalCTA() {
  return (
    <section className="relative overflow-hidden border-t border-border">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute left-1/2 top-1/2 size-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand/10 blur-[120px] anim-glow" />
      </div>
      <div className="mx-auto max-w-3xl px-5 py-24 text-center">
        <Reveal>
          <div className="mx-auto mb-6 flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-brand/70 text-white shadow-lg shadow-brand/30">
            <Brain className="size-7" />
          </div>
          <h2 className="text-3xl font-bold tracking-tight md:text-5xl">
            Give your business <span className="text-gradient-brand">a brain.</span>
          </h2>
          <p className="mt-4 text-muted-foreground">Set up in minutes. See your first commitments extracted today.</p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/signup"
              className="group inline-flex items-center gap-1.5 rounded-xl bg-brand px-6 py-3.5 text-sm font-semibold text-brand-foreground shadow-lg shadow-brand/25 transition-all hover:-translate-y-0.5 hover:shadow-xl"
            >
              Start free trial <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link href="/login" className="rounded-xl border border-border bg-card px-6 py-3.5 text-sm font-semibold hover:bg-muted">
              Try the live demo
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------- Helpers */

function Section({ children, id, muted }: { children: React.ReactNode; id?: string; muted?: boolean }) {
  return (
    <section id={id} className={cn("border-t border-border", muted && "bg-muted/30")}>
      <div className="mx-auto max-w-6xl px-5 py-20 md:py-24">{children}</div>
    </section>
  );
}

function SectionHeading({ eyebrow, title, subtitle }: { eyebrow?: string; title: string; subtitle?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      {eyebrow && (
        <span className="text-xs font-semibold uppercase tracking-wider text-brand">{eyebrow}</span>
      )}
      <h2 className="mt-2 text-3xl font-bold tracking-tight md:text-4xl">{title}</h2>
      {subtitle && <p className="mt-3 text-muted-foreground">{subtitle}</p>}
    </div>
  );
}

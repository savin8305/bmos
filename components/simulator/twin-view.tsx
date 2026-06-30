"use client";

import { useState } from "react";
import {
  Lightbulb,
  Baby,
  ShoppingCart,
  TrendingUp,
  Users2,
  UserCircle2,
  Workflow as WorkflowIcon,
  Network,
  Banknote,
  ShieldAlert,
  Dices,
  Puzzle,
  Rocket,
  Map as MapIcon,
  Gauge,
  ChevronDown,
  AlertTriangle,
  ArrowRight,
  Quote,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { MermaidDiagram } from "@/components/simulator/MermaidDiagram";
import {
  type DigitalTwin,
  type Level,
  type TwinScores,
  SCENARIO_ORDER,
  SCORE_FIELDS,
  scoreGoodness,
} from "@/lib/simulator-types";

/* ------------------------------------------------------------------ helpers */

const LEVELS: Level[] = ["low", "medium", "high"];

function levelVariant(l: Level): "green" | "amber" | "red" {
  return l === "high" ? "red" : l === "medium" ? "amber" : "green";
}

function goodnessColor(goodness: number): string {
  if (goodness >= 7) return "bg-emerald-500";
  if (goodness >= 4) return "bg-amber-500";
  return "bg-red-500";
}

/** Section wrapper with a numbered step badge + icon header. */
function Section({
  id,
  step,
  title,
  subtitle,
  icon: Icon,
  children,
}: {
  id: string;
  step: number;
  title: string;
  subtitle?: string;
  icon: typeof Lightbulb;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-20">
      <div className="mb-4 flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <Icon className="size-5" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Step {step}
          </p>
          <h2 className="text-lg font-bold tracking-tight">{title}</h2>
          {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function Pill({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex rounded-md bg-muted px-2 py-1 text-xs text-foreground/80">
      {children}
    </span>
  );
}

function BulletList({ items }: { items: string[] }) {
  if (!items.length) return <p className="text-sm text-muted-foreground">—</p>;
  return (
    <ul className="space-y-1">
      {items.map((it, i) => (
        <li key={i} className="flex gap-2 text-sm">
          <span className="mt-2 size-1.5 shrink-0 rounded-full bg-muted-foreground/50" />
          <span>{it}</span>
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------- step 2 */

function SimpleExplanations({ twin }: { twin: DigitalTwin }) {
  const cards = [
    { label: "To a child", icon: Baby, text: twin.simpleExplanations.child, tint: "text-pink-500" },
    { label: "To a customer", icon: ShoppingCart, text: twin.simpleExplanations.customer, tint: "text-blue-500" },
    { label: "To an investor", icon: TrendingUp, text: twin.simpleExplanations.investor, tint: "text-emerald-500" },
    { label: "To a team member", icon: Users2, text: twin.simpleExplanations.teamMember, tint: "text-violet-500" },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {cards.map((c) => (
        <Card key={c.label} className="p-4">
          <div className="mb-2 flex items-center gap-2">
            <c.icon className={cn("size-4", c.tint)} />
            <span className="text-sm font-semibold">{c.label}</span>
          </div>
          <p className="text-sm leading-relaxed text-foreground/85">{c.text || "—"}</p>
        </Card>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------- step 3 */

function ActorTable({ twin }: { twin: DigitalTwin }) {
  if (!twin.actors.length) return <p className="text-sm text-muted-foreground">No actors identified.</p>;
  return (
    <Card className="overflow-hidden">
      <div className="grid grid-cols-[1.2fr_2fr_2fr] gap-px bg-border text-sm">
        <div className="bg-muted/60 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Who
        </div>
        <div className="bg-muted/60 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Does what
        </div>
        <div className="bg-muted/60 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Gets what
        </div>
        {twin.actors.map((a, i) => (
          <FragmentRow key={i} a={a} />
        ))}
      </div>
    </Card>
  );
}

function FragmentRow({ a }: { a: DigitalTwin["actors"][number] }) {
  return (
    <>
      <div className="bg-card px-4 py-3">
        <p className="font-medium">{a.name}</p>
        <Badge variant="gray" className="mt-1">
          {a.type}
        </Badge>
      </div>
      <div className="bg-card px-4 py-3 text-foreground/85">{a.does}</div>
      <div className="bg-card px-4 py-3 text-foreground/85">{a.gets}</div>
    </>
  );
}

/* ------------------------------------------------------------------- step 4 */

function CharacterCard({ c }: { c: DigitalTwin["characters"][number] }) {
  const [open, setOpen] = useState(false);
  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted">
          <UserCircle2 className="size-6 text-muted-foreground" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{c.name}</p>
          <p className="text-sm text-muted-foreground">{c.role}</p>
        </div>
      </div>

      <dl className="mt-3 space-y-2 text-sm">
        <Row label="Goal" value={c.goal} />
        <Row label="Motivation" value={c.motivation} />
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Pain points
          </dt>
          <dd className="mt-1 flex flex-wrap gap-1.5">
            {c.painPoints.length ? (
              c.painPoints.map((p, i) => (
                <span
                  key={i}
                  className="rounded-md bg-red-50 px-2 py-0.5 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300"
                >
                  {p}
                </span>
              ))
            ) : (
              <span className="text-muted-foreground">—</span>
            )}
          </dd>
        </div>
      </dl>

      <button
        onClick={() => setOpen((o) => !o)}
        className="mt-3 flex w-full items-center justify-between rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm font-medium transition-colors hover:bg-muted"
      >
        A day in the life
        <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="mt-3 space-y-3 text-sm">
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Daily activities
            </p>
            <BulletList items={c.dailyActivities} />
          </div>
          <Row label="Decision process" value={c.decisionProcess} />
          <div className="rounded-lg bg-muted/50 p-3 italic leading-relaxed text-foreground/85">
            {c.dayInLife || "—"}
          </div>
        </div>
      )}
    </Card>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-foreground/85">{value || "—"}</dd>
    </div>
  );
}

/* ------------------------------------------------------------------- step 5 */

function InteractionFlow({ interaction }: { interaction: DigitalTwin["interactions"][number] }) {
  return (
    <Card className="p-4">
      <div className="mb-3 flex items-center gap-2">
        <WorkflowIcon className="size-4 text-muted-foreground" />
        <h3 className="font-semibold">{interaction.name}</h3>
      </div>
      <ol className="space-y-0">
        {interaction.steps.map((s, i) => (
          <li key={i}>
            <div className="flex gap-3">
              <div className="flex flex-col items-center">
                <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
                  {i + 1}
                </div>
                {i < interaction.steps.length - 1 && <div className="my-0.5 w-px flex-1 bg-border" />}
              </div>
              <div className="pb-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {s.stage}
                </p>
                <p className="text-sm text-foreground/85">{s.detail}</p>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}

/* ------------------------------------------------------------------- step 6 */

function ArchitectureTabs({ twin }: { twin: DigitalTwin }) {
  const tabs = [
    { key: "systemMap", label: "System Map", code: twin.architecture.systemMap },
    { key: "dataFlow", label: "Data Flow", code: twin.architecture.dataFlow },
    { key: "processMap", label: "Process Map", code: twin.architecture.processMap },
  ];
  const [active, setActive] = useState(tabs[0].key);
  const current = tabs.find((t) => t.key === active)!;
  return (
    <Card className="p-4">
      <div className="mb-4 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setActive(t.key)}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
              active === t.key
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      <MermaidDiagram key={current.key} code={current.code} />
    </Card>
  );
}

/* ------------------------------------------------------------------- step 7 */

function BusinessEngine({ twin }: { twin: DigitalTwin }) {
  const be = twin.businessEngine;
  return (
    <div className="space-y-4">
      {/* Funnel */}
      <div className="flex flex-wrap items-stretch gap-2">
        {be.funnel.map((f, i) => (
          <div key={i} className="flex items-stretch gap-2">
            <div className="w-44 rounded-lg border border-border bg-card p-3">
              <p className="text-sm font-semibold">{f.stage}</p>
              <p className="mt-1 text-xs text-muted-foreground">{f.detail}</p>
            </div>
            {i < be.funnel.length - 1 && (
              <div className="flex items-center text-muted-foreground">
                <ArrowRight className="size-4" />
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <Card className="p-4">
          <h4 className="mb-2 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
            Revenue sources
          </h4>
          <BulletList items={be.revenueSources} />
        </Card>
        <Card className="p-4">
          <h4 className="mb-2 text-sm font-semibold text-red-600 dark:text-red-400">Costs</h4>
          <BulletList items={be.costs} />
        </Card>
        <Card className="p-4">
          <h4 className="mb-2 text-sm font-semibold">Margins</h4>
          <p className="text-sm text-foreground/85">{be.margins || "—"}</p>
        </Card>
        <Card className="p-4">
          <h4 className="mb-2 text-sm font-semibold text-amber-600 dark:text-amber-400">
            Bottlenecks &amp; risks
          </h4>
          <BulletList items={[...be.bottlenecks, ...be.risks]} />
        </Card>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------- step 8 */

function RiskMatrix({ twin }: { twin: DigitalTwin }) {
  // Rows: impact high→low (top→bottom). Cols: probability low→high.
  const rows: Level[] = ["high", "medium", "low"];
  const cellTone = (prob: Level, impact: Level) => {
    const score = LEVELS.indexOf(prob) + LEVELS.indexOf(impact); // 0..4
    if (score >= 4) return "bg-red-500/15 border-red-500/30";
    if (score >= 3) return "bg-amber-500/15 border-amber-500/30";
    if (score >= 2) return "bg-yellow-500/10 border-yellow-500/25";
    return "bg-emerald-500/10 border-emerald-500/25";
  };

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="flex gap-2">
          <div className="flex items-center">
            <span className="rotate-180 text-xs font-semibold uppercase tracking-wide text-muted-foreground [writing-mode:vertical-rl]">
              Impact →
            </span>
          </div>
          <div className="flex-1">
            <div className="grid grid-cols-3 gap-2">
              {rows.map((impact) =>
                LEVELS.map((prob) => {
                  const here = twin.risks.filter(
                    (r) => r.probability === prob && r.impact === impact,
                  );
                  return (
                    <div
                      key={`${impact}-${prob}`}
                      className={cn(
                        "min-h-[88px] rounded-lg border p-2 text-xs",
                        cellTone(prob, impact),
                      )}
                    >
                      {here.map((r, i) => (
                        <p key={i} className="mb-1 font-medium leading-tight">
                          • {r.title}
                        </p>
                      ))}
                    </div>
                  );
                }),
              )}
            </div>
            <div className="mt-1 grid grid-cols-3 gap-2 text-center text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <span>Low prob.</span>
              <span>Med prob.</span>
              <span>High prob.</span>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid gap-3 md:grid-cols-2">
        {twin.risks.map((r, i) => (
          <Card key={i} className="p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <Badge variant="gray" className="mb-1">
                  {r.category}
                </Badge>
                <p className="font-medium">{r.title}</p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <Badge variant={levelVariant(r.probability)}>P: {r.probability}</Badge>
                <Badge variant={levelVariant(r.impact)}>I: {r.impact}</Badge>
              </div>
            </div>
            <p className="mt-2 text-sm text-foreground/85">
              <span className="font-medium text-emerald-600 dark:text-emerald-400">Solution: </span>
              {r.solution}
            </p>
          </Card>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------- step 9 */

function ScenarioGrid({ twin }: { twin: DigitalTwin }) {
  const tone: Record<string, string> = {
    A: "border-l-emerald-500",
    B: "border-l-blue-500",
    C: "border-l-red-500",
    D: "border-l-violet-500",
    E: "border-l-amber-500",
    F: "border-l-slate-500",
  };
  // Render in canonical A–F order, falling back to whatever the model returned.
  const byKey = new Map(twin.scenarios.map((s) => [s.key?.toUpperCase?.() ?? s.key, s]));
  const ordered = SCENARIO_ORDER.map(
    (o) => byKey.get(o.key) ?? twin.scenarios.find((s) => s.title === o.title),
  ).filter(Boolean) as DigitalTwin["scenarios"];
  const list = ordered.length ? ordered : twin.scenarios;

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {list.map((s, i) => (
        <Card key={i} className={cn("border-l-4 p-4", tone[s.key?.toUpperCase?.()] ?? "border-l-slate-500")}>
          <div className="mb-1 flex items-center gap-2">
            <span className="flex size-6 items-center justify-center rounded-full bg-muted text-xs font-bold">
              {s.key}
            </span>
            <h3 className="font-semibold">{s.title}</h3>
          </div>
          <p className="text-sm text-foreground/85">{s.narrative}</p>
          <p className="mt-2 rounded-md bg-muted/60 px-3 py-2 text-sm">
            <span className="font-semibold">Outcome: </span>
            {s.outcome}
          </p>
        </Card>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ step 10 */

function FeatureCards({ twin }: { twin: DigitalTwin }) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {twin.features.map((f, i) => (
        <Card key={i} className="p-4">
          <h3 className="font-semibold">{f.name}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{f.why}</p>
          <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <Mini label="Who" value={f.who} />
            <Mini label="Business" value={f.businessImpact} />
            <Mini label="Revenue" value={f.revenueImpact} />
            <Mini label="Operations" value={f.operationalImpact} />
          </dl>
          <p className="mt-3 flex items-start gap-1.5 rounded-md bg-red-50 px-2.5 py-1.5 text-xs text-red-700 dark:bg-red-950/30 dark:text-red-300">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
            <span>
              <span className="font-semibold">If removed: </span>
              {f.ifRemoved}
            </span>
          </p>
        </Card>
      ))}
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-muted/50 p-2">
      <dt className="font-semibold uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-foreground/85">{value || "—"}</dd>
    </div>
  );
}

/* ------------------------------------------------------------------ step 12 */

function FutureTimeline({ twin }: { twin: DigitalTwin }) {
  return (
    <div className="relative space-y-4 pl-6">
      <div className="absolute bottom-2 left-2 top-2 w-px bg-border" />
      {twin.futureVersions.map((v, i) => (
        <div key={i} className="relative">
          <div className="absolute -left-[18px] top-1 size-3 rounded-full border-2 border-background bg-primary" />
          <Card className="p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge>{v.label}</Badge>
              <Badge variant="outline">{v.horizon}</Badge>
            </div>
            <p className="mt-2 text-sm text-foreground/85">{v.description}</p>
          </Card>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ step 13 */

function Roadmap({ twin }: { twin: DigitalTwin }) {
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      {twin.roadmap.map((p, i) => (
        <Card key={i} className="p-4">
          <div className="mb-3 flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground">
              {i + 1}
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                {p.phase}
              </p>
              <h3 className="font-semibold leading-tight">{p.name}</h3>
            </div>
          </div>
          <div className="space-y-3 text-sm">
            <div>
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Goals
              </p>
              <BulletList items={p.goals} />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {p.features.map((f, j) => (
                <Pill key={j}>{f}</Pill>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Stat label="Team" value={p.team} />
              <Stat label="Cost" value={p.cost} />
              <Stat label="Revenue" value={p.revenue} />
            </div>
            {p.risks.length > 0 && (
              <p className="text-xs text-amber-600 dark:text-amber-400">
                <span className="font-semibold">Risks: </span>
                {p.risks.join(" · ")}
              </p>
            )}
          </div>
        </Card>
      ))}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-muted/50 p-2 text-center">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-xs font-medium">{value || "—"}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ step 14 */

function ScoreBars({ scores }: { scores: TwinScores }) {
  return (
    <Card className="p-5">
      <div className="space-y-3">
        {SCORE_FIELDS.map((f) => {
          const value = scores[f.key];
          const goodness = scoreGoodness(f.key, value);
          return (
            <div key={f.key} className="flex items-center gap-3">
              <span className="w-40 shrink-0 text-sm text-foreground/85">
                {f.label}
                {f.invert && <span className="text-muted-foreground"> ↓</span>}
              </span>
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
                <div
                  className={cn("h-full rounded-full transition-all", goodnessColor(goodness))}
                  style={{ width: `${value * 10}%` }}
                />
              </div>
              <span className="w-10 shrink-0 text-right text-sm font-semibold tabular-nums">
                {value}/10
              </span>
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        ↓ = lower is better (complexity, execution difficulty). Bar color reflects how favorable the
        score is.
      </p>
    </Card>
  );
}

/* --------------------------------------------------------------------- main */

export function TwinView({ twin }: { twin: DigitalTwin }) {
  return (
    <div className="space-y-10">
      {/* Step 1 — one sentence (hero) */}
      <section id="one-sentence">
        <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent p-6">
          <div className="flex items-start gap-3">
            <Quote className="size-6 shrink-0 text-primary/60" />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Step 1 · The idea in one sentence
              </p>
              <p className="mt-1 text-xl font-semibold leading-snug tracking-tight">
                {twin.oneSentence}
              </p>
            </div>
          </div>
        </Card>
      </section>

      <Section id="simple" step={2} title="In simple language" icon={Lightbulb}>
        <SimpleExplanations twin={twin} />
      </Section>

      <Section
        id="world"
        step={3}
        title="The visual world"
        subtitle="Who does what, and what they get back."
        icon={Users2}
      >
        <ActorTable twin={twin} />
      </Section>

      <Section id="characters" step={4} title="Character simulator" icon={UserCircle2}>
        <div className="grid gap-3 md:grid-cols-2">
          {twin.characters.map((c, i) => (
            <CharacterCard key={i} c={c} />
          ))}
        </div>
      </Section>

      <Section
        id="interactions"
        step={5}
        title="Interaction simulator"
        subtitle="Trigger → action → response → backend → impact → outcome."
        icon={WorkflowIcon}
      >
        <div className="grid gap-3 md:grid-cols-2">
          {twin.interactions.map((it, i) => (
            <InteractionFlow key={i} interaction={it} />
          ))}
        </div>
      </Section>

      <Section id="architecture" step={6} title="System architecture" icon={Network}>
        <ArchitectureTabs twin={twin} />
      </Section>

      <Section id="business" step={7} title="Business engine" icon={Banknote}>
        <BusinessEngine twin={twin} />
      </Section>

      <Section id="risks" step={8} title="Risk simulator" icon={ShieldAlert}>
        <RiskMatrix twin={twin} />
      </Section>

      <Section id="scenarios" step={9} title="Scenario engine" icon={Dices}>
        <ScenarioGrid twin={twin} />
      </Section>

      <Section id="features" step={10} title="Feature impact simulator" icon={Puzzle}>
        <FeatureCards twin={twin} />
      </Section>

      <Section id="future" step={12} title="Future simulator" icon={Rocket}>
        <FutureTimeline twin={twin} />
      </Section>

      <Section id="roadmap" step={13} title="Execution roadmap" icon={MapIcon}>
        <Roadmap twin={twin} />
      </Section>

      <Section id="scores" step={14} title="Digital twin score" icon={Gauge}>
        <ScoreBars scores={twin.scores} />
      </Section>

      {twin.assumptions.length > 0 && (
        <section id="assumptions">
          <Card className="border-amber-300/40 bg-amber-50/50 p-5 dark:border-amber-900/40 dark:bg-amber-950/20">
            <div className="mb-2 flex items-center gap-2">
              <AlertTriangle className="size-4 text-amber-600 dark:text-amber-400" />
              <h2 className="font-semibold">Assumptions made</h2>
            </div>
            <BulletList items={twin.assumptions} />
          </Card>
        </section>
      )}
    </div>
  );
}

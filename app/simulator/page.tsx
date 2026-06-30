"use client";

import { useEffect, useRef, useState } from "react";
import {
  Boxes,
  Sparkles,
  Loader2,
  Upload,
  Wand2,
  AlertCircle,
  RotateCcw,
  SlidersHorizontal,
  ChevronDown,
  Download,
  FileText,
  Eye,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { TwinView } from "@/components/simulator/twin-view";
import {
  type CustomizationVariables,
  type DigitalTwin,
  EMPTY_VARIABLES,
  VARIABLE_FIELDS,
  overallScore,
} from "@/lib/simulator-types";
import { EXAMPLE_CONTENT, EXAMPLE_TWIN } from "@/lib/simulator-example";

const STEP_LABELS = [
  "Reading the idea…",
  "Mapping the ecosystem…",
  "Profiling characters…",
  "Tracing interactions…",
  "Drawing the architecture…",
  "Modeling the business engine…",
  "Simulating risks & scenarios…",
  "Scoring the digital twin…",
];

const JUMP_LINKS: { id: string; label: string }[] = [
  { id: "one-sentence", label: "Idea" },
  { id: "simple", label: "Simple" },
  { id: "world", label: "World" },
  { id: "characters", label: "Characters" },
  { id: "interactions", label: "Interactions" },
  { id: "architecture", label: "Architecture" },
  { id: "business", label: "Business" },
  { id: "risks", label: "Risks" },
  { id: "scenarios", label: "Scenarios" },
  { id: "features", label: "Features" },
  { id: "future", label: "Future" },
  { id: "roadmap", label: "Roadmap" },
  { id: "scores", label: "Score" },
];

export default function SimulatorPage() {
  const [content, setContent] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [vars, setVars] = useState<CustomizationVariables>(EMPTY_VARIABLES);
  const [panelOpen, setPanelOpen] = useState(false);
  const [twin, setTwin] = useState<DigitalTwin | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  // Animate the "building…" status while we wait on the single API call.
  useEffect(() => {
    if (!loading) return;
    setStepIdx(0);
    const t = setInterval(() => setStepIdx((i) => (i + 1) % STEP_LABELS.length), 2200);
    return () => clearInterval(t);
  }, [loading]);

  async function build() {
    if (content.trim().length < 40 || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, variables: vars }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "The simulation failed.");
      setTwin(body.twin as DigitalTwin);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setContent(String(reader.result || ""));
      setFileName(file.name);
    };
    reader.readAsText(file);
  }

  /** Load the pre-built example twin instantly (no API call). */
  function loadExample() {
    setContent(EXAMPLE_CONTENT);
    setFileName(null);
    setError(null);
    setTwin(EXAMPLE_TWIN);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function exportJson() {
    if (!twin) return;
    const blob = new Blob([JSON.stringify(twin, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${twin.ideaName.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-digital-twin.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const setVar = (key: keyof CustomizationVariables, value: string) =>
    setVars((v) => ({ ...v, [key]: value }));

  const customizationPanel = (
    <Card className="overflow-hidden">
      <button
        onClick={() => setPanelOpen((o) => !o)}
        className="flex w-full items-center justify-between px-4 py-3 text-left"
      >
        <span className="flex items-center gap-2 text-sm font-semibold">
          <SlidersHorizontal className="size-4 text-muted-foreground" />
          Customization panel
          <span className="font-normal text-muted-foreground">— tweak assumptions, then re-run</span>
        </span>
        <ChevronDown className={cn("size-4 transition-transform", panelOpen && "rotate-180")} />
      </button>
      {panelOpen && (
        <div className="border-t border-border p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {VARIABLE_FIELDS.map((f) => (
              <div key={f.key}>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  {f.label}
                </label>
                <Input
                  value={vars[f.key]}
                  onChange={(e) => setVar(f.key, e.target.value)}
                  placeholder={f.placeholder}
                  className="h-9 text-sm"
                />
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Leave a field blank to let the AI infer it. Filled fields become hard constraints — the
            whole simulation adapts to them when you re-run.
          </p>
        </div>
      )}
    </Card>
  );

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-border bg-background/85 px-6 py-4 backdrop-blur md:px-8">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Boxes className="size-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold tracking-tight">
                {twin ? twin.ideaName : "Idea Simulator"}
              </h1>
              <p className="truncate text-xs text-muted-foreground">
                {twin ? "Digital twin — walk inside the idea" : "Turn any idea into a living digital twin"}
              </p>
            </div>
          </div>

          {twin && (
            <div className="flex shrink-0 items-center gap-2">
              <div className="hidden items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5 sm:flex">
                <span className="text-xs text-muted-foreground">Twin score</span>
                <span className="text-base font-bold tabular-nums">
                  {overallScore(twin.scores)}
                  <span className="text-xs font-normal text-muted-foreground">/10</span>
                </span>
              </div>
              <Button variant="outline" size="sm" onClick={exportJson} title="Download as JSON" aria-label="Download as JSON">
                <Download className="size-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setTwin(null);
                  setError(null);
                  window.scrollTo({ top: 0 });
                }}
              >
                <RotateCcw className="size-4" /> New idea
              </Button>
            </div>
          )}
        </div>

        {/* Jump nav (results only) */}
        {twin && (
          <div className="mx-auto mt-3 max-w-5xl">
            <div className="flex flex-wrap gap-1.5">
              {JUMP_LINKS.map((l) => (
                <a
                  key={l.id}
                  href={`#${l.id}`}
                  className="rounded-full border border-border bg-card px-2.5 py-0.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  {l.label}
                </a>
              ))}
            </div>
          </div>
        )}
      </header>

      <div className="mx-auto max-w-5xl px-6 py-6 md:px-8">
        {!twin ? (
          /* ---------------------------------------------------------- input */
          <div className="space-y-4">
            <div className="text-center">
              <h2 className="text-2xl font-bold tracking-tight">
                Walk inside any idea before you build it
              </h2>
              <p className="mx-auto mt-1 max-w-2xl text-sm text-muted-foreground">
                Paste a PRD, business plan, pitch, website copy, or a rough idea. The engine builds a
                complete digital twin — actors, characters, flows, architecture, money, risks,
                scenarios, roadmap, and a scorecard you can explore and re-simulate.
              </p>
              <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground">
                New here?{" "}
                <button onClick={loadExample} className="font-medium text-foreground underline underline-offset-2">
                  See a finished example
                </button>{" "}
                — a complete twin of this very product, the Business Memory &amp; Execution OS.
              </p>
            </div>

            <Textarea
              value={content}
              onChange={(e) => {
                setContent(e.target.value);
                setFileName(null);
              }}
              placeholder="Paste your idea, PRD, business plan, or pitch here…"
              className="min-h-[240px] resize-y text-sm"
            />

            <div className="flex flex-wrap items-center gap-2">
              <Button onClick={build} disabled={loading || content.trim().length < 40} className="flex-1 sm:flex-none">
                {loading ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> Building…
                  </>
                ) : (
                  <>
                    <Sparkles className="size-4" /> Build Digital Twin
                  </>
                )}
              </Button>
              <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={loading}>
                <Upload className="size-4" /> Upload file
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept=".txt,.md,.markdown,.json,.csv,.html,.htm,text/plain"
                className="hidden"
                onChange={onFile}
              />
              <Button variant="secondary" onClick={loadExample} disabled={loading}>
                <Eye className="size-4" /> See a finished example
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setContent(EXAMPLE_CONTENT);
                  setFileName(null);
                }}
                disabled={loading}
              >
                <Wand2 className="size-4" /> Load the example idea
              </Button>
              {fileName && (
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <FileText className="size-3.5" /> {fileName}
                </span>
              )}
            </div>

            <p className="text-xs text-muted-foreground">
              Text-based files work best (.txt, .md, .json, .csv, .html). For PDFs or decks, copy the
              text and paste it above.
            </p>

            {customizationPanel}

            {loading && (
              <Card className="flex items-center gap-3 p-4">
                <Loader2 className="size-5 shrink-0 animate-spin text-primary" />
                <div>
                  <p className="text-sm font-medium">{STEP_LABELS[stepIdx]}</p>
                  <p className="text-xs text-muted-foreground">
                    Building all 14 layers of the twin — this usually takes 30–60 seconds.
                  </p>
                </div>
              </Card>
            )}

            {error && !loading && (
              <div className="flex items-start gap-3 rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <div className="flex-1">
                  <p>{error}</p>
                  <button onClick={build} className="mt-1 font-medium underline">
                    Retry
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* --------------------------------------------------------- results */
          <div className="space-y-6">
            {customizationPanel}
            {panelOpen && (
              <div className="flex justify-end">
                <Button onClick={build} disabled={loading}>
                  {loading ? (
                    <>
                      <Loader2 className="size-4 animate-spin" /> Re-simulating…
                    </>
                  ) : (
                    <>
                      <RotateCcw className="size-4" /> Re-run with these settings
                    </>
                  )}
                </Button>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-3 rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <p>{error}</p>
              </div>
            )}

            <div className={cn(loading && "pointer-events-none opacity-50 transition-opacity")}>
              <TwinView twin={twin} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

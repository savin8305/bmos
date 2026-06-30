"use client";

import { useState } from "react";
import useSWR from "swr";
import { HardHat, CloudRain, Loader2, Plus, AlertTriangle } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { relativeTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { SiteUpdateView } from "@/lib/types";

interface ProjectProgress {
  id: string;
  name: string;
  progressPct: number | null;
  trend: number[];
  lastUpdate: string | null;
  recentIssue: string | null;
  weatherImpact: string | null;
}
interface Resp {
  projects: ProjectProgress[];
  recentUpdates: SiteUpdateView[];
}

export function ConstructionWidget() {
  const { data, mutate } = useSWR<Resp>("/api/industry/construction");
  const [showAdd, setShowAdd] = useState(false);
  const projects = data?.projects ?? [];
  const updates = data?.recentUpdates ?? [];

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-semibold">
            <HardHat className="size-5 text-blue-600 dark:text-blue-400" /> Project Progress
          </h2>
          <Button size="sm" variant="ghost" onClick={() => setShowAdd((v) => !v)}>
            <Plus className="size-4" /> Update
          </Button>
        </div>
        {showAdd && <AddUpdate onAdded={() => { setShowAdd(false); mutate(); }} />}
        {projects.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">No active projects yet.</p>
        ) : (
          <div className="space-y-3">
            {projects.map((p) => {
              const trendUp = p.trend.length >= 2 && p.trend[p.trend.length - 1] > p.trend[0];
              return (
                <div key={p.id}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">{p.name}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {p.progressPct != null ? `${Math.round(p.progressPct)}%` : "—"}
                      {p.trend.length >= 2 && (
                        <span className={cn("ml-1", trendUp ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400")}>
                          {trendUp ? "↑" : "→"}
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-blue-500" style={{ width: `${Math.min(100, p.progressPct ?? 0)}%` }} />
                  </div>
                  {(p.recentIssue || p.weatherImpact) && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400">
                      {p.weatherImpact ? <CloudRain className="size-3" /> : <AlertTriangle className="size-3" />}
                      {p.weatherImpact || p.recentIssue}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card className="p-5">
        <h2 className="mb-3 flex items-center gap-2 font-semibold">
          <HardHat className="size-5 text-blue-600 dark:text-blue-400" /> Recent Site Updates
        </h2>
        {updates.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            No site updates yet. Supervisors can send them via WhatsApp.
          </p>
        ) : (
          <ul className="space-y-3">
            {updates.map((u) => (
              <li key={u.id} className="border-b border-border pb-2 text-sm last:border-0">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{u.projectName ?? "Site"}</span>
                  <span className="text-xs text-muted-foreground">{relativeTime(u.date)}</span>
                </div>
                <p className="text-foreground/90">{u.workDone}</p>
                <div className="mt-0.5 flex flex-wrap gap-2 text-xs text-muted-foreground">
                  {u.progressPct != null && <span>{Math.round(u.progressPct)}% complete</span>}
                  {u.weatherImpact && <span className="text-amber-600 dark:text-amber-400">· {u.weatherImpact}</span>}
                  {u.photos.length > 0 && <span>· 📷 {u.photos.length}</span>}
                  <span>· {u.reportedBy}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function AddUpdate({ onAdded }: { onAdded: () => void }) {
  const [project, setProject] = useState("");
  const [work, setWork] = useState("");
  const [pct, setPct] = useState("");
  const [busy, setBusy] = useState(false);

  async function add() {
    if (!project.trim() || !work.trim()) return;
    setBusy(true);
    try {
      await fetch("/api/industry/construction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectName: project, workDone: work, progressPct: pct ? Number(pct) : null }),
      });
      onAdded();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mb-3 grid gap-2 rounded-lg border border-border bg-muted/30 p-3 sm:grid-cols-4">
      <Input placeholder="Site / project" value={project} onChange={(e) => setProject(e.target.value)} className="h-9" />
      <Input placeholder="Work done" value={work} onChange={(e) => setWork(e.target.value)} className="h-9 sm:col-span-2" />
      <div className="flex gap-2">
        <Input placeholder="%" value={pct} onChange={(e) => setPct(e.target.value)} className="h-9 w-16" />
        <Button size="sm" onClick={add} disabled={busy}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : "Add"}
        </Button>
      </div>
    </div>
  );
}

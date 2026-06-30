"use client";

import { useState } from "react";
import useSWR from "swr";
import { Boxes, AlertTriangle, Loader2, Plus, Link2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { relativeTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { DependencyImpact, MaterialOrderView } from "@/lib/types";

interface Resp {
  orders: MaterialOrderView[];
  summary: { total: number; delayed: number };
}

const STATUS_BADGE: Record<string, "green" | "amber" | "red" | "blue" | "gray"> = {
  ordered: "gray",
  in_transit: "blue",
  delivered: "green",
  delayed: "red",
  cancelled: "gray",
};

export function ManufacturingWidget() {
  const { data, mutate } = useSWR<Resp>("/api/industry/manufacturing");
  const [showAdd, setShowAdd] = useState(false);
  const [deps, setDeps] = useState<DependencyImpact[] | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  const orders = data?.orders ?? [];
  const delayed = data?.summary.delayed ?? 0;

  async function analyze() {
    setAnalyzing(true);
    try {
      const res = await fetch("/api/industry/manufacturing/dependencies");
      const body = await res.json();
      setDeps(body.dependencies ?? []);
    } finally {
      setAnalyzing(false);
    }
  }

  return (
    <Card className="p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-semibold">
          <Boxes className="size-5 text-blue-600 dark:text-blue-400" /> Material Orders
          {delayed > 0 && <Badge variant="red">{delayed} delayed</Badge>}
        </h2>
        <div className="flex gap-2">
          {delayed > 0 && (
            <Button size="sm" variant="outline" onClick={analyze} disabled={analyzing}>
              {analyzing ? <Loader2 className="size-4 animate-spin" /> : <Link2 className="size-4" />}
              Check project impact
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => setShowAdd((v) => !v)}>
            <Plus className="size-4" /> Add
          </Button>
        </div>
      </div>

      {showAdd && <AddOrder onAdded={() => { setShowAdd(false); mutate(); }} />}

      {/* Dependency impact callouts */}
      {deps && deps.length > 0 && (
        <div className="mb-3 space-y-2">
          {deps.map((d) =>
            d.affectedProjects.map((p, i) => (
              <div
                key={`${d.materialOrderId}-${i}`}
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
              >
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <span>
                  <strong>{p.project}</strong> may be delayed — {p.impact}
                </span>
              </div>
            )),
          )}
        </div>
      )}

      {orders.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          No material orders yet. They&apos;re extracted from your messages, or add one above.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="py-2 text-left font-medium">Item</th>
                <th className="py-2 text-left font-medium">Vendor</th>
                <th className="py-2 text-left font-medium">Project</th>
                <th className="py-2 text-left font-medium">Expected</th>
                <th className="py-2 text-left font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr
                  key={o.id}
                  className={cn("border-b border-border last:border-0", o.effectiveStatus === "delayed" && "bg-red-50/50 dark:bg-red-950/20")}
                >
                  <td className="py-2 font-medium">
                    {o.itemName}
                    {o.quantity ? <span className="text-muted-foreground"> ×{o.quantity}{o.unit ? ` ${o.unit}` : ""}</span> : null}
                  </td>
                  <td className="py-2 text-muted-foreground">{o.vendor}</td>
                  <td className="py-2 text-muted-foreground">{o.projectName ?? "—"}</td>
                  <td className="py-2 text-muted-foreground">{o.expectedDate ? relativeTime(o.expectedDate) : "—"}</td>
                  <td className="py-2">
                    <Badge variant={STATUS_BADGE[o.effectiveStatus] ?? "gray"}>{o.effectiveStatus.replace(/_/g, " ")}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function AddOrder({ onAdded }: { onAdded: () => void }) {
  const [item, setItem] = useState("");
  const [vendor, setVendor] = useState("");
  const [expected, setExpected] = useState("");
  const [project, setProject] = useState("");
  const [busy, setBusy] = useState(false);

  async function add() {
    if (!item.trim() || !vendor.trim()) return;
    setBusy(true);
    try {
      await fetch("/api/industry/manufacturing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemName: item, vendor, expectedDate: expected || null, project: project || null }),
      });
      onAdded();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mb-3 grid gap-2 rounded-lg border border-border bg-muted/30 p-3 sm:grid-cols-4">
      <Input placeholder="Item" value={item} onChange={(e) => setItem(e.target.value)} className="h-9" />
      <Input placeholder="Vendor" value={vendor} onChange={(e) => setVendor(e.target.value)} className="h-9" />
      <Input placeholder="Expected (e.g. Friday)" value={expected} onChange={(e) => setExpected(e.target.value)} className="h-9" />
      <div className="flex gap-2">
        <Input placeholder="Project" value={project} onChange={(e) => setProject(e.target.value)} className="h-9" />
        <Button size="sm" onClick={add} disabled={busy}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : "Add"}
        </Button>
      </div>
    </div>
  );
}

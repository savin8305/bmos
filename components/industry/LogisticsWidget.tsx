"use client";

import { useState } from "react";
import useSWR from "swr";
import { Truck, Loader2, Plus, MapPin } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { isDueToday, relativeTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { DeliveryTripView, VehicleView } from "@/lib/types";

interface Resp {
  trips: DeliveryTripView[];
  vehicles: VehicleView[];
}

const TRIP_BADGE: Record<string, "green" | "amber" | "red" | "blue" | "gray"> = {
  scheduled: "blue",
  in_transit: "amber",
  delivered: "green",
  delayed: "red",
  failed: "red",
};
const VEHICLE_BADGE: Record<string, "green" | "amber" | "gray"> = {
  available: "green",
  in_use: "amber",
  maintenance: "gray",
};

export function LogisticsWidget() {
  const { data, mutate } = useSWR<Resp>("/api/industry/logistics");
  const [showAdd, setShowAdd] = useState(false);
  const trips = data?.trips ?? [];
  const vehicles = data?.vehicles ?? [];
  const today = trips.filter((t) => isDueToday(t.scheduledDate));

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-semibold">
            <Truck className="size-5 text-blue-600 dark:text-blue-400" /> Today&apos;s Deliveries
          </h2>
          <Button size="sm" variant="ghost" onClick={() => setShowAdd((v) => !v)}>
            <Plus className="size-4" /> Trip
          </Button>
        </div>
        {showAdd && <AddTrip onAdded={() => { setShowAdd(false); mutate(); }} />}
        {today.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">No deliveries scheduled today.</p>
        ) : (
          <ul className="space-y-2">
            {today.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-2 text-sm">
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <MapPin className="size-3.5 shrink-0 text-muted-foreground" />
                  <span className="truncate">{t.origin} → {t.destination}</span>
                </span>
                <Badge variant={TRIP_BADGE[t.effectiveStatus] ?? "gray"}>{t.effectiveStatus.replace(/_/g, " ")}</Badge>
              </li>
            ))}
          </ul>
        )}
        {/* All delayed (any day) */}
        {trips.filter((t) => t.effectiveStatus === "delayed" && !isDueToday(t.scheduledDate)).length > 0 && (
          <div className="mt-3 border-t border-border pt-3">
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Delayed</p>
            <ul className="space-y-1 text-sm">
              {trips.filter((t) => t.effectiveStatus === "delayed").slice(0, 5).map((t) => (
                <li key={t.id} className="flex items-center justify-between text-red-600 dark:text-red-400">
                  <span className="truncate">{t.origin} → {t.destination}</span>
                  <span className="text-xs">{relativeTime(t.scheduledDate)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      <Card className="p-5">
        <h2 className="mb-3 flex items-center gap-2 font-semibold">
          <Truck className="size-5 text-blue-600 dark:text-blue-400" /> Fleet Status
        </h2>
        {vehicles.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            No vehicles yet. Add them in onboarding or via the logistics API.
          </p>
        ) : (
          <ul className="space-y-2">
            {vehicles.map((v) => (
              <li key={v.id} className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate font-medium">
                  {v.name}
                  {v.currentDriver && <span className="ml-1 text-xs text-muted-foreground">· {v.currentDriver}</span>}
                </span>
                <Badge variant={VEHICLE_BADGE[v.status] ?? "gray"} className={cn(v.status === "maintenance" && "opacity-80")}>
                  {v.status.replace(/_/g, " ")}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function AddTrip({ onAdded }: { onAdded: () => void }) {
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [scheduled, setScheduled] = useState("");
  const [busy, setBusy] = useState(false);

  async function add() {
    if (!origin.trim() || !destination.trim()) return;
    setBusy(true);
    try {
      await fetch("/api/industry/logistics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "trip", origin, destination, scheduledDate: scheduled || "today" }),
      });
      onAdded();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mb-3 grid gap-2 rounded-lg border border-border bg-muted/30 p-3 sm:grid-cols-4">
      <Input placeholder="Origin" value={origin} onChange={(e) => setOrigin(e.target.value)} className="h-9" />
      <Input placeholder="Destination" value={destination} onChange={(e) => setDestination(e.target.value)} className="h-9" />
      <Input placeholder="When (e.g. today)" value={scheduled} onChange={(e) => setScheduled(e.target.value)} className="h-9" />
      <Button size="sm" onClick={add} disabled={busy}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : "Add"}
      </Button>
    </div>
  );
}

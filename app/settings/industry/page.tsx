"use client";

import { useState } from "react";
import useSWR from "swr";
import { Factory, Truck, HardHat, Building2, Check, Loader2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/ui/PageHeader";
import { cn } from "@/lib/utils";
import type { IndustryModule } from "@/lib/types";

type Choice = IndustryModule | "generic";

const OPTIONS: { value: Choice; label: string; icon: typeof Factory; preview: string[] }[] = [
  {
    value: "generic",
    label: "Generic (no module)",
    icon: Building2,
    preview: ["The core product, unchanged.", "No extra dashboard widgets or entities."],
  },
  {
    value: "manufacturing",
    label: "Manufacturing",
    icon: Factory,
    preview: [
      "Material Orders widget on the dashboard",
      "Extraction also captures material orders (item, vendor, expected date)",
      "Delay → project dependency analysis",
      "Briefing: 📦 Material & Supply Chain section",
    ],
  },
  {
    value: "logistics",
    label: "Logistics",
    icon: Truck,
    preview: [
      "Today's Deliveries + Fleet Status widgets",
      "Extraction also captures delivery trips (origin, destination, schedule)",
      "Delayed deliveries flagged",
      "Briefing: 🚚 Fleet & Deliveries section",
    ],
  },
  {
    value: "construction",
    label: "Construction",
    icon: HardHat,
    preview: [
      "Project Progress + Site Updates widgets",
      "Extraction also captures site progress updates",
      "WhatsApp site-update capture (photo + caption)",
      "Briefing: 🏗️ Site Progress section",
    ],
  },
];

export default function IndustrySettingsPage() {
  const { data, isLoading, mutate } = useSWR<{ module: IndustryModule | null }>("/api/industry");
  const current: Choice = data?.module ?? "generic";
  const [saving, setSaving] = useState<Choice | null>(null);

  async function choose(value: Choice) {
    setSaving(value);
    try {
      await fetch("/api/industry", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ module: value === "generic" ? null : value }),
      });
      await mutate();
    } finally {
      setSaving(null);
    }
  }

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: "Settings", href: "/settings" }, { label: "Industry Module" }]}
        title="Industry Module"
        subtitle="Tailor BizMemory to your industry. Additive — switching back to generic hides the extras without losing data."
      />

      <div className="mx-auto max-w-3xl space-y-3 px-6 py-6 md:px-8">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 w-full" />)
        ) : (
          OPTIONS.map((o) => {
            const Icon = o.icon;
            const active = current === o.value;
            return (
              <Card
                key={o.value}
                className={cn("p-5 transition-colors", active ? "border-brand ring-1 ring-brand/40" : "hover:border-border/80")}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className={cn("flex size-10 items-center justify-center rounded-lg", active ? "bg-brand/15 text-brand" : "bg-muted text-muted-foreground")}>
                      <Icon className="size-5" />
                    </div>
                    <div>
                      <p className="font-semibold">{o.label}</p>
                      <ul className="mt-1 space-y-0.5 text-sm text-muted-foreground">
                        {o.preview.map((p, i) => (
                          <li key={i}>• {p}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant={active ? "secondary" : "default"}
                    disabled={active || saving !== null}
                    onClick={() => choose(o.value)}
                  >
                    {saving === o.value ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : active ? (
                      <>
                        <Check className="size-4" /> Selected
                      </>
                    ) : (
                      "Select"
                    )}
                  </Button>
                </div>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}

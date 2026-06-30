"use client";

import useSWR from "swr";
import { ManufacturingWidget } from "./ManufacturingWidget";
import { LogisticsWidget } from "./LogisticsWidget";
import { ConstructionWidget } from "./ConstructionWidget";
import type { IndustryModule } from "@/lib/types";

/**
 * Renders the dashboard widget for the selected industry module, or nothing for
 * a generic business (industryModule = null). Additive by design.
 */
export function IndustryWidget() {
  const { data } = useSWR<{ module: IndustryModule | null }>("/api/industry", { revalidateOnFocus: false });
  const module = data?.module ?? null;
  if (!module) return null;
  if (module === "manufacturing") return <ManufacturingWidget />;
  if (module === "logistics") return <LogisticsWidget />;
  if (module === "construction") return <ConstructionWidget />;
  return null;
}

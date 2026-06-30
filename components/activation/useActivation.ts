"use client";

import useSWR from "swr";
import type { ActivationData } from "@/lib/activation";

/** Live onboarding stage + unlocked nav tier + checklist (SWR-cached, app-wide). */
export function useActivation() {
  const { data, error, isLoading, mutate } = useSWR<ActivationData>("/api/activation", {
    revalidateOnFocus: false,
    dedupingInterval: 15_000,
  });
  return { activation: data, loading: isLoading, error, mutate };
}

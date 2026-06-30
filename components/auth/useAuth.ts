"use client";

import useSWR from "swr";
import type { Entitlements, Feature, PlanId } from "@/lib/plans";

export interface Me {
  authenticated: boolean;
  user?: { id: string; email: string; name: string | null; role: string };
  business?: { id: string; name: string; plan: PlanId; planStatus: string; trialEndsAt: string | null };
  entitlements?: Entitlements;
}

/** Current user + plan + entitlements (SWR-cached, shared across the app). */
export function useAuth() {
  const { data, error, isLoading, mutate } = useSWR<Me>("/api/auth/me", {
    revalidateOnFocus: false,
    dedupingInterval: 10_000,
  });
  return {
    me: data,
    loading: isLoading,
    error,
    mutate,
    authenticated: !!data?.authenticated,
    plan: data?.business?.plan,
    can: (f: Feature) => !!data?.entitlements?.[f],
  };
}

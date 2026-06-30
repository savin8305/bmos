"use client";

import { usePathname } from "next/navigation";
import { Sidebar } from "@/components/Sidebar";
import { Header } from "@/components/layout/Header";
import { GlobalSearch } from "@/components/GlobalSearch";
import { useAuth } from "@/components/auth/useAuth";
import { UpgradeWall } from "@/components/auth/UpgradeWall";
import { featureForPath } from "@/lib/plans";
import { isMarketingPath } from "@/lib/marketing";

/** Auth pages render bare (no sidebar/header). */
function isBareAuth(path: string): boolean {
  return path === "/login" || path === "/signup";
}

export function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  if (isMarketingPath(pathname) || isBareAuth(pathname)) {
    return <>{children}</>;
  }

  return (
    <>
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="min-w-0 flex-1">
          <Header />
          <GatedContent pathname={pathname}>{children}</GatedContent>
        </main>
      </div>
      <GlobalSearch />
    </>
  );
}

/** Centrally gate premium routes by path so no per-page wiring is needed. */
function GatedContent({ pathname, children }: { pathname: string; children: React.ReactNode }) {
  const { loading, can, plan, authenticated } = useAuth();
  const feature = featureForPath(pathname);

  // While we don't know yet, or there's no gate, or the user is entitled, show it.
  if (!feature || loading || !authenticated || can(feature)) return <>{children}</>;
  return <UpgradeWall feature={feature} currentPlan={plan} />;
}

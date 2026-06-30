"use client";

import { ThemeProvider } from "next-themes";
import { SWRConfig } from "swr";

/** App-wide client providers: theme (dark/light) + SWR default fetcher. */
const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res.json();
};

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
      <SWRConfig value={{ fetcher, revalidateOnFocus: false }}>{children}</SWRConfig>
    </ThemeProvider>
  );
}

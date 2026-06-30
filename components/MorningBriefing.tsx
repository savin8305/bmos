"use client";

import useSWR from "swr";
import ReactMarkdown from "react-markdown";
import { useState } from "react";
import { ChevronDown, ChevronRight, RefreshCw, Sparkles } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface BriefingResponse {
  date: string;
  briefing?: string;
  error?: string;
}

export function MorningBriefing() {
  const [open, setOpen] = useState(true);
  const { data, error, isLoading, isValidating, mutate } = useSWR<BriefingResponse>(
    "/api/briefing",
    { revalidateOnFocus: false },
  );

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 p-4">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex min-w-0 items-center gap-2 text-left"
        >
          {open ? (
            <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
          ) : (
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
          )}
          <Sparkles className="size-4 shrink-0 text-amber-500" />
          <span className="font-semibold">Your Morning Briefing</span>
          {data?.date && (
            <span className="hidden truncate text-sm text-muted-foreground sm:inline">
              · {data.date}
            </span>
          )}
        </button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => mutate()}
          disabled={isValidating}
          className="shrink-0"
        >
          <RefreshCw className={cn("size-4", isValidating && "animate-spin")} />
          <span className="hidden sm:inline">Refresh</span>
        </Button>
      </div>

      {open && (
        <div className="border-t border-border px-5 py-4">
          {isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-4 w-1/3" />
            </div>
          ) : error || data?.error ? (
            <p className="text-sm text-muted-foreground">
              {data?.error || "Couldn't generate the briefing."}{" "}
              <button onClick={() => mutate()} className="text-blue-600 underline dark:text-blue-400">
                Try again
              </button>
            </p>
          ) : (
            <div className="prose-chat max-w-none text-sm text-foreground/90">
              <ReactMarkdown>{data?.briefing ?? ""}</ReactMarkdown>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

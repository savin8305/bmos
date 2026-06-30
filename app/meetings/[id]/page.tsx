"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import useSWR from "swr";
import {
  Video,
  Sparkles,
  Loader2,
  ListChecks,
  Lightbulb,
  Tag,
  FileText,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionCard } from "@/components/ui/SectionCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Avatar } from "@/components/ui/Avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { relativeTime, absoluteTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { MeetingDetail } from "@/lib/meetings";

const PLATFORM_LABEL: Record<string, string> = {
  zoom: "Zoom",
  google_meet: "Google Meet",
  teams: "Microsoft Teams",
  upload: "Uploaded transcript",
  manual: "Manual",
};

export default function MeetingDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const { data, error, isLoading, mutate } = useSWR<{ meeting: MeetingDetail }>(
    id ? `/api/meetings/${id}` : null,
  );
  const meeting = data?.meeting;

  const [summarizing, setSummarizing] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  async function summarize() {
    if (!id) return;
    setSummarizing(true);
    setSummaryError(null);
    try {
      const res = await fetch(`/api/meetings/${id}/summarize`, { method: "POST" });
      const b = await res.json();
      if (!res.ok) throw new Error(b.error || "Failed to summarize.");
      await mutate();
    } catch (err) {
      setSummaryError(err instanceof Error ? err.message : "Failed to summarize.");
    } finally {
      setSummarizing(false);
    }
  }

  return (
    <div className="min-h-full">
      <PageHeader
        title={meeting?.title || "Meeting"}
        subtitle={meeting ? PLATFORM_LABEL[meeting.platform] ?? meeting.platform : undefined}
        breadcrumbs={[
          { label: "Meetings", href: "/meetings" },
          { label: meeting?.title || "Detail" },
        ]}
        actions={
          meeting?.hasTranscript ? (
            <Button onClick={summarize} disabled={summarizing}>
              {summarizing ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : (
                <Sparkles className="mr-2 size-4" />
              )}
              {meeting.summary ? "Regenerate summary" : "Generate AI summary"}
            </Button>
          ) : undefined
        }
      />

      <div className="space-y-5 p-6 md:p-8">
        {isLoading && (
          <div className="space-y-4">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-48 w-full" />
          </div>
        )}

        {error && !isLoading && (
          <EmptyState
            icon={<AlertTriangle className="size-6" />}
            title="Couldn't load this meeting"
            description={error instanceof Error ? error.message : "Unknown error."}
            action={
              <Link href="/meetings">
                <Button variant="outline">Back to Meetings</Button>
              </Link>
            }
          />
        )}

        {meeting && (
          <>
            {/* Status strip */}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-border bg-card px-5 py-4 text-sm">
              <span className="inline-flex items-center gap-2 font-medium">
                <Video className="size-4 text-brand" />
                {PLATFORM_LABEL[meeting.platform] ?? meeting.platform}
              </span>
              <StatusPill status={meeting.status} />
              <span className="text-muted-foreground">
                {meeting.commitmentCount} commitment{meeting.commitmentCount === 1 ? "" : "s"}
              </span>
              {meeting.duration != null && (
                <span className="text-muted-foreground">
                  {Math.round(meeting.duration / 60)} min
                </span>
              )}
              <span className="text-muted-foreground">
                Captured {relativeTime(meeting.createdAt)}
              </span>
            </div>

            {summaryError && (
              <div className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-2 text-sm text-danger">
                {summaryError}
              </div>
            )}

            <div className="grid gap-5 lg:grid-cols-3">
              <div className="space-y-5 lg:col-span-2">
                {/* AI summary */}
                <SectionCard
                  title="AI summary"
                  subtitle={meeting.summary ? undefined : "Not generated yet"}
                  action={<Sparkles className="size-4 text-brand" />}
                >
                  {meeting.summary ? (
                    <p className="text-sm leading-relaxed text-foreground/90">{meeting.summary}</p>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      {meeting.hasTranscript
                        ? "Click “Generate AI summary” to distill this transcript into a summary, decisions, and topics."
                        : "No transcript is attached to this meeting, so a summary can't be generated."}
                    </p>
                  )}
                </SectionCard>

                {/* Key decisions */}
                {meeting.keyDecisions.length > 0 && (
                  <SectionCard title="Key decisions" action={<ListChecks className="size-4 text-success" />}>
                    <ul className="space-y-2">
                      {meeting.keyDecisions.map((d, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm">
                          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                          <span>{d}</span>
                        </li>
                      ))}
                    </ul>
                  </SectionCard>
                )}

                {/* Commitments */}
                <SectionCard
                  title="Extracted commitments"
                  subtitle={`${meeting.commitments.length} tracked from this meeting`}
                >
                  {meeting.commitments.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No commitments were extracted from this meeting.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {meeting.commitments.map((c) => (
                        <div
                          key={c.id}
                          className="flex items-start gap-3 rounded-lg border border-border p-3"
                        >
                          <Avatar name={c.owner} size="sm" />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium">{c.task}</p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              <span className="font-medium text-foreground/80">{c.owner}</span>
                              {c.client ? ` · ${c.client}` : ""}
                              {c.deadline ? ` · ${relativeTime(c.deadline)}` : ""}
                            </p>
                          </div>
                          <span
                            className={cn(
                              "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                              c.status === "done"
                                ? "bg-success/15 text-success"
                                : c.status === "overdue"
                                  ? "bg-danger/15 text-danger"
                                  : "bg-muted text-muted-foreground",
                            )}
                          >
                            {c.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </SectionCard>

                {/* Transcript preview */}
                {meeting.transcriptPreview && (
                  <SectionCard title="Transcript preview" action={<FileText className="size-4 text-muted-foreground" />}>
                    <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded-lg bg-muted/50 p-3 font-mono text-xs leading-relaxed text-muted-foreground">
                      {meeting.transcriptPreview}
                      {meeting.transcriptPreview.length >= 1600 ? "\n…" : ""}
                    </pre>
                  </SectionCard>
                )}
              </div>

              {/* Right rail */}
              <div className="space-y-5">
                {meeting.keyTopics.length > 0 && (
                  <SectionCard title="Topics" action={<Tag className="size-4 text-brand" />}>
                    <div className="flex flex-wrap gap-2">
                      {meeting.keyTopics.map((t, i) => (
                        <span
                          key={i}
                          className="rounded-full bg-brand/10 px-2.5 py-1 text-xs font-medium text-brand"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  </SectionCard>
                )}

                <SectionCard title="Details">
                  <dl className="space-y-2.5 text-sm">
                    <Row label="Organizer" value={meeting.organizer || "—"} />
                    <Row
                      label="Scheduled"
                      value={meeting.scheduledStart ? absoluteTime(meeting.scheduledStart) : "—"}
                    />
                    <Row
                      label="Started"
                      value={meeting.actualStart ? absoluteTime(meeting.actualStart) : "—"}
                    />
                    <Row label="Format" value={meeting.transcriptFormat || "—"} />
                    <Row
                      label="Processed"
                      value={meeting.processedAt ? relativeTime(meeting.processedAt) : "—"}
                    />
                  </dl>
                </SectionCard>

                {meeting.processingError && (
                  <div className="rounded-lg border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning">
                    <p className="flex items-center gap-2 font-medium">
                      <AlertTriangle className="size-4" /> Processing note
                    </p>
                    <p className="mt-1 text-xs">{meeting.processingError}</p>
                  </div>
                )}

                {!meeting.summary && meeting.hasTranscript && (
                  <SectionCard title="Tip">
                    <p className="flex items-start gap-2 text-sm text-muted-foreground">
                      <Lightbulb className="mt-0.5 size-4 shrink-0 text-warning" />
                      Generate an AI summary to surface decisions and topics — useful for sharing
                      what happened with people who missed the meeting.
                    </p>
                  </SectionCard>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="truncate text-right font-medium">{value}</dd>
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const tone =
    status === "processed"
      ? "bg-success/15 text-success"
      : status === "failed"
        ? "bg-danger/15 text-danger"
        : status === "no_recording"
          ? "bg-muted text-muted-foreground"
          : "bg-warning/15 text-warning";
  return (
    <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold capitalize", tone)}>
      {status.replace(/_/g, " ")}
    </span>
  );
}

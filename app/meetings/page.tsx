"use client";

import { useState } from "react";
import useSWR from "swr";
import Link from "next/link";
import {
  Video,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Clock,
  FileText,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { SectionCard } from "@/components/ui/SectionCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { cn } from "@/lib/utils";
import { relativeTime } from "@/lib/dates";

interface MeetingRow {
  id: string;
  title: string | null;
  platform: string;
  status: string;
  commitmentCount: number;
  duration: number | null;
  scheduledStart: string | null;
  createdAt: string;
  processingError: string | null;
}
interface MeetingsResp {
  meetings: MeetingRow[];
  total: number;
  totalCommitments: number;
}

const PLATFORM_LABEL: Record<string, string> = {
  zoom: "Zoom",
  google_meet: "Google Meet",
  teams: "Teams",
  upload: "Upload",
  manual: "Manual",
};

const STATUS_META: Record<string, { label: string; cls: string; icon: typeof CheckCircle2 }> = {
  processed: { label: "Processed", cls: "bg-success/15 text-success", icon: CheckCircle2 },
  extracting: { label: "Extracting", cls: "bg-brand/15 text-brand", icon: Loader2 },
  transcribing: { label: "Transcribing", cls: "bg-brand/15 text-brand", icon: Loader2 },
  pending: { label: "Pending", cls: "bg-warning/15 text-warning", icon: Clock },
  no_recording: { label: "No transcript", cls: "bg-muted text-muted-foreground", icon: FileText },
  failed: { label: "Failed", cls: "bg-danger/15 text-danger", icon: AlertTriangle },
};

export default function MeetingsPage() {
  const { data, isLoading, mutate } = useSWR<MeetingsResp>("/api/meetings");
  const meetings = data?.meetings ?? [];

  const [title, setTitle] = useState("");
  const [platform, setPlatform] = useState("upload");
  const [participants, setParticipants] = useState("");
  const [transcript, setTranscript] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!transcript.trim() || busy) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/meetings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, platform, participants, transcript }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Failed to process.");
      if (body.error) {
        setMsg({ kind: "err", text: body.error });
      } else {
        setMsg({ kind: "ok", text: `Extracted ${body.saved ?? 0} commitment${body.saved === 1 ? "" : "s"} from this meeting.` });
        setTranscript("");
        setTitle("");
        setParticipants("");
      }
      mutate();
    } catch (err) {
      setMsg({ kind: "err", text: err instanceof Error ? err.message : "Something went wrong." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Meetings"
        subtitle="Turn meeting transcripts into tracked commitments — Zoom, Meet, Teams, or pasted notes."
      />

      <div className="space-y-6 px-6 py-6 md:px-8">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          <MetricCard label="Meetings" value={data?.total ?? 0} tone="brand" icon={<Video className="size-5" />} loading={isLoading} />
          <MetricCard label="Commitments from meetings" value={data?.totalCommitments ?? 0} tone="success" icon={<Sparkles className="size-5" />} loading={isLoading} />
          <MetricCard
            label="Avg per meeting"
            value={data && data.total ? Math.round((data.totalCommitments / data.total) * 10) / 10 : 0}
            tone="default"
            icon={<FileText className="size-5" />}
            loading={isLoading}
          />
        </div>

        {/* Process a transcript */}
        <SectionCard title="Process a transcript" subtitle="Paste a VTT, SRT, Google Meet, or plain transcript. AI extracts every commitment.">
          <form onSubmit={submit} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Meeting title" />
              <Select value={platform} onChange={(e) => setPlatform(e.target.value)} aria-label="Platform">
                {Object.entries(PLATFORM_LABEL).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </Select>
              <Input value={participants} onChange={(e) => setParticipants(e.target.value)} placeholder="Participants (comma-separated)" />
            </div>
            <Textarea
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="Paste the meeting transcript here…"
              className="min-h-[140px] font-mono text-xs"
            />
            <div className="flex items-center gap-3">
              <Button type="submit" disabled={busy || !transcript.trim()}>
                {busy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                Extract commitments
              </Button>
              {msg && (
                <span className={cn("text-sm", msg.kind === "ok" ? "text-success" : "text-danger")}>{msg.text}</span>
              )}
            </div>
          </form>
        </SectionCard>

        {/* Meeting list */}
        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : meetings.length === 0 ? (
          <EmptyState
            icon={<Video className="size-7" />}
            title="No meetings processed yet"
            description="Paste a transcript above to extract its commitments, or connect Zoom / Google Meet / Teams (coming in Phase 9)."
          />
        ) : (
          <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
            {meetings.map((m) => {
              const meta = STATUS_META[m.status] ?? STATUS_META.pending;
              const Icon = meta.icon;
              return (
                <Link
                  key={m.id}
                  href={`/meetings/${m.id}`}
                  className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/40"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                    <Video className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{m.title || "Untitled meeting"}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {PLATFORM_LABEL[m.platform] ?? m.platform} · {relativeTime(m.scheduledStart ?? m.createdAt)}
                      {m.processingError ? ` · ${m.processingError}` : ""}
                    </p>
                  </div>
                  {m.commitmentCount > 0 && (
                    <span className="hidden shrink-0 rounded-full bg-success/15 px-2 py-0.5 font-mono text-xs font-medium text-success sm:inline-block">
                      {m.commitmentCount} commitments
                    </span>
                  )}
                  <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium", meta.cls)}>
                    <Icon className={cn("size-3.5", (m.status === "extracting" || m.status === "transcribing") && "animate-spin")} />
                    {meta.label}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

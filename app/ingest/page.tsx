"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { Loader2, Sparkles, Wand2, ArrowRight, Trash2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { CommitmentCard } from "@/components/CommitmentCard";
import { cn } from "@/lib/utils";
import type { Commitment, ExtractedCommitment, SourceType, IngestStats } from "@/lib/types";

const SOURCE_TABS: { value: SourceType; label: string; placeholder: string }[] = [
  {
    value: "meeting",
    label: "Meeting Notes",
    placeholder: "Paste your meeting transcript or notes here…",
  },
  { value: "email", label: "Email Thread", placeholder: "Paste the email thread here…" },
  { value: "chat", label: "WhatsApp / Chat", placeholder: "Paste your WhatsApp or Slack export here…" },
  { value: "manual", label: "Manual Entry", placeholder: "Type or paste anything here…" },
];

const SAMPLE_TEXT = `Discussed Q3 deliverables. Rahul will send the revised proposal to Acme Corp by Thursday. Priya needs to complete the API integration for Project Phoenix before Friday EOD. We agreed that sales team will follow up with all pending leads by next Monday. Deepak promised the client demo will be ready by 25th June.`;

/** A saved commitment plus a dirty flag for the review-and-edit step. */
type ReviewItem = Commitment & { _dirty?: boolean };

export default function IngestPage() {
  const router = useRouter();
  const [sourceType, setSourceType] = useState<SourceType>("meeting");
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<ReviewItem[] | null>(null);
  const [saving, setSaving] = useState(false);

  const { data: stats, mutate: mutateStats } = useSWR<IngestStats>("/api/extract");

  const activeTab = SOURCE_TABS.find((t) => t.value === sourceType)!;

  async function handleExtract() {
    if (!text.trim()) return;
    setLoading(true);
    setError(null);
    setResults(null);
    try {
      const res = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, sourceType }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Extraction failed.");
      setResults(body.commitments as ReviewItem[]);
      mutateStats();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  function updateResult(id: string, patch: Partial<ExtractedCommitment>) {
    setResults((prev) =>
      prev
        ? prev.map((r) => (r.id === id ? { ...r, ...patch, _dirty: true } : r))
        : prev,
    );
  }

  async function removeResult(id: string) {
    setResults((prev) => (prev ? prev.filter((r) => r.id !== id) : prev));
    await fetch(`/api/commitments/${id}`, { method: "DELETE" }).catch(() => {});
    mutateStats();
  }

  async function handleSaveAll() {
    if (!results) return;
    setSaving(true);
    try {
      const dirty = results.filter((r) => r._dirty);
      await Promise.all(
        dirty.map((r) =>
          fetch(`/api/commitments/${r.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              owner: r.owner,
              task: r.task,
              client: r.client,
              project: r.project,
              deadlineRaw: r.deadlineRaw,
              priority: r.priority,
            }),
          }),
        ),
      );
      router.push("/dashboard");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      {/* Header */}
      <PageHeader
        title="Extract Commitments"
        subtitle="Paste any meeting notes, WhatsApp export, or email thread — the AI pulls out who promised what, for whom, and by when."
        actions={
          stats ? (
            <p className="text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{stats.today}</span> extracted today ·{" "}
              <span className="font-medium text-foreground">{stats.week}</span> this week ·{" "}
              <span className="font-medium text-foreground">{stats.total}</span> total
            </p>
          ) : undefined
        }
      />

      <div className="mx-auto max-w-3xl px-6 py-6 md:px-8">
        {/* Source type tabs */}
        <div className="mb-3 flex flex-wrap gap-2">
          {SOURCE_TABS.map((tab) => (
            <button
              key={tab.value}
              onClick={() => setSourceType(tab.value)}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
                sourceType === tab.value
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Input */}
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={activeTab.placeholder}
          className="min-h-[200px] resize-y text-sm"
        />

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button onClick={handleExtract} disabled={loading || !text.trim()} className="flex-1 sm:flex-none">
            {loading ? (
              <>
                <Loader2 className="size-4 animate-spin" /> Analyzing…
              </>
            ) : (
              <>
                <Sparkles className="size-4" /> Extract Commitments
              </>
            )}
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setSourceType("meeting");
              setText(SAMPLE_TEXT);
            }}
            disabled={loading}
          >
            <Wand2 className="size-4" /> Try with sample meeting notes
          </Button>
        </div>

        {/* Loading state */}
        {loading && (
          <div className="mt-6 flex items-center gap-3 rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Analyzing text with AI…
          </div>
        )}

        {/* Error state */}
        {error && !loading && (
          <div className="mt-6 flex items-start gap-3 rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <div className="flex-1">
              <p>{error}</p>
              <button onClick={handleExtract} className="mt-1 font-medium underline">
                Retry
              </button>
            </div>
          </div>
        )}

        {/* Results */}
        {results && !loading && (
          <div className="mt-8">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">
                {results.length > 0
                  ? `Found ${results.length} commitment${results.length === 1 ? "" : "s"}`
                  : "No commitments found"}
              </h2>
            </div>

            {results.length === 0 ? (
              <EmptyState
                icon={<Sparkles className="size-6" />}
                title="No commitments found"
                description="The AI didn't find any commitments in that text. Try pasting notes that include who agreed to do what, and by when."
              />
            ) : (
              <>
                <p className="mb-3 text-xs text-muted-foreground">
                  These are already saved to your dashboard. Edit any field below, then save your
                  changes.
                </p>
                <div className="space-y-3">
                  {results.map((r) => (
                    <div key={r.id} className="group relative">
                      <CommitmentCard
                        editable
                        commitment={{
                          owner: r.owner,
                          task: r.task,
                          client: r.client,
                          project: r.project,
                          deadlineRaw: r.deadlineRaw,
                          priority: r.priority,
                          confidence: r.confidence ?? "medium",
                        }}
                        onChange={(patch) => updateResult(r.id, patch)}
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        className="absolute right-2 top-2 size-8 text-muted-foreground hover:text-danger"
                        onClick={() => removeResult(r.id)}
                        title="Remove this commitment"
                        aria-label="Remove this commitment"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  ))}
                </div>

                <div className="mt-5 flex justify-end">
                  <Button onClick={handleSaveAll} disabled={saving}>
                    {saving ? (
                      <>
                        <Loader2 className="size-4 animate-spin" /> Saving…
                      </>
                    ) : (
                      <>
                        Save changes &amp; view on Dashboard <ArrowRight className="size-4" />
                      </>
                    )}
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

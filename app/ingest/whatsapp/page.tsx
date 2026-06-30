"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  Upload,
  FileText,
  Loader2,
  CheckCircle2,
  ArrowRight,
  AlertCircle,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { CommitmentCard } from "@/components/CommitmentCard";
import { cn } from "@/lib/utils";
import type { Commitment } from "@/lib/types";

const MAX_BYTES = 10 * 1024 * 1024;

type Phase = "idle" | "processing" | "done" | "error";

export default function WhatsAppIngestPage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<Commitment[]>([]);
  const [summary, setSummary] = useState<{ found: number; saved: number; skipped: number } | null>(
    null,
  );

  function addFiles(list: FileList | null) {
    if (!list) return;
    const incoming = Array.from(list).filter((f) => f.name.toLowerCase().endsWith(".txt"));
    const valid = incoming.filter((f) => f.size <= MAX_BYTES);
    setError(
      incoming.length !== Array.from(list).length
        ? "Only .txt WhatsApp exports are supported."
        : valid.length !== incoming.length
          ? "Some files exceeded the 10MB limit and were skipped."
          : null,
    );
    setFiles((prev) => [...prev, ...valid].slice(0, 10));
  }

  async function process() {
    if (files.length === 0) return;
    setPhase("processing");
    setError(null);
    setResults([]);
    setSummary(null);
    setProgress("Uploading…");

    try {
      if (files.length === 1) {
        const fd = new FormData();
        fd.append("file", files[0]);
        setProgress("Analyzing chat with AI…");
        const res = await fetch("/api/integrations/whatsapp/upload", { method: "POST", body: fd });
        const body = await res.json();
        if (!res.ok) throw new Error(body.error || "Upload failed.");
        setResults(body.commitments ?? []);
        setSummary({ found: body.found, saved: body.saved, skipped: body.skipped });
      } else {
        const fd = new FormData();
        files.forEach((f) => fd.append("files", f));
        const res = await fetch("/api/integrations/whatsapp/bulk", { method: "POST", body: fd });
        if (!res.ok || !res.body) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error || "Bulk upload failed.");
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        const collected: Commitment[] = [];
        let buffer = "";
        let totals = { found: 0, saved: 0, skipped: 0 };
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split("\n\n");
          buffer = events.pop() ?? "";
          for (const evt of events) {
            const line = evt.replace(/^data:\s*/, "").trim();
            if (!line) continue;
            const data = JSON.parse(line);
            if (data.type === "file-start") {
              setProgress(`Processing file ${data.index + 1} of ${data.total}: ${data.name}`);
            } else if (data.type === "progress") {
              setProgress(
                `File ${data.index + 1}: chunk ${data.chunk}/${data.chunks} — ${data.foundSoFar} commitments so far`,
              );
            } else if (data.type === "file-done") {
              collected.push(...(data.commitments ?? []));
              setResults([...collected]);
            } else if (data.type === "done") {
              totals = { found: data.totalFound, saved: data.totalSaved, skipped: data.totalSkipped };
            }
          }
        }
        setSummary(totals);
      }
      setPhase("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setPhase("error");
    }
  }

  return (
    <div>
      <PageHeader
        title="Import WhatsApp Chats"
        subtitle="Export a chat as a .txt file and drop it here — we'll pull out every commitment."
      />

      <div className="mx-auto max-w-3xl space-y-6 px-6 py-6 md:px-8">
        {/* Instructions */}
        <Card className="p-4">
          <p className="mb-2 text-sm font-medium">How to export a WhatsApp chat</p>
          <ol className="space-y-1 text-sm text-muted-foreground">
            <li>1. Open the WhatsApp chat you want to import.</li>
            <li>2. Tap ⋮ (three dots) → <span className="font-medium text-foreground">More</span> → <span className="font-medium text-foreground">Export chat</span>.</li>
            <li>3. Choose <span className="font-medium text-foreground">“Without media”</span>.</li>
            <li>4. Save the .txt file and upload it below.</li>
          </ol>
        </Card>

        {/* Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            addFiles(e.dataTransfer.files);
          }}
          onClick={() => inputRef.current?.click()}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors",
            dragOver ? "border-primary bg-accent" : "border-border hover:bg-accent/50",
          )}
        >
          <Upload className="mb-2 size-7 text-muted-foreground" />
          <p className="text-sm font-medium">Drag &amp; drop .txt exports here</p>
          <p className="text-xs text-muted-foreground">or click to browse · up to 10 files · max 10MB each</p>
          <input
            ref={inputRef}
            type="file"
            accept=".txt,text/plain"
            multiple
            className="hidden"
            onChange={(e) => addFiles(e.target.files)}
          />
        </div>

        {/* Selected files */}
        {files.length > 0 && (
          <div className="space-y-2">
            {files.map((f, i) => (
              <div
                key={`${f.name}-${i}`}
                className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm"
              >
                <FileText className="size-4 text-muted-foreground" />
                <span className="flex-1 truncate">{f.name}</span>
                <span className="text-xs text-muted-foreground">{(f.size / 1024).toFixed(0)} KB</span>
                {phase !== "processing" && (
                  <button
                    onClick={() => setFiles((prev) => prev.filter((_, idx) => idx !== i))}
                    className="text-muted-foreground hover:text-danger"
                    aria-label="Remove"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>
            ))}
            <Button onClick={process} disabled={phase === "processing"} className="w-full sm:w-auto">
              {phase === "processing" ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Processing…
                </>
              ) : (
                <>
                  Extract commitments from {files.length} file{files.length === 1 ? "" : "s"}
                </>
              )}
            </Button>
          </div>
        )}

        {/* Progress */}
        {phase === "processing" && (
          <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            {progress || "Working…"}
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="flex items-start gap-3 rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Results */}
        {phase === "done" && summary && (
          <div>
            <div className="mb-3 flex items-center gap-2">
              <CheckCircle2 className="size-5 text-success" />
              <h2 className="text-lg font-semibold">
                Saved {summary.saved} commitment{summary.saved === 1 ? "" : "s"}
              </h2>
              <span className="text-sm text-muted-foreground">
                ({summary.found} found{summary.skipped ? `, ${summary.skipped} duplicate skipped` : ""})
              </span>
            </div>
            {results.length > 0 ? (
              <div className="space-y-3">
                {results.map((c) => (
                  <CommitmentCard
                    key={c.id}
                    commitment={{
                      owner: c.owner,
                      task: c.task,
                      client: c.client,
                      project: c.project,
                      deadlineRaw: c.deadlineRaw,
                      priority: c.priority,
                      confidence: c.confidence ?? "medium",
                    }}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<FileText className="size-6" />}
                title="No commitments were found in these chats."
              />
            )}
            <div className="mt-5 flex justify-end">
              <Link href="/dashboard">
                <Button>
                  View on Dashboard <ArrowRight className="size-4" />
                </Button>
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

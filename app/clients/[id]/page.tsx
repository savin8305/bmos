"use client";

import useSWR from "swr";
import Link from "next/link";
import { useState } from "react";
import { Plus, Sparkles, FolderGit2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { PriorityBadge } from "@/components/PriorityBadge";
import { AddCommitmentModal } from "@/components/AddCommitmentModal";
import { relativeTime, absoluteTime } from "@/lib/dates";
import type { Commitment } from "@/lib/types";

interface ClientDetail {
  client: { id: string; name: string; status: string; riskScore: number; industry: string | null };
  projects: { id: string; name: string; status: string }[];
  commitments: Commitment[];
}

export default function ClientDetailPage({ params }: { params: { id: string } }) {
  const { data, isLoading, mutate } = useSWR<ClientDetail>(`/api/clients/${params.id}`);
  const { data: summaryData } = useSWR<{ summary: string | null }>(`/api/clients/${params.id}/summary`);
  const [modalOpen, setModalOpen] = useState(false);

  if (isLoading) {
    return (
      <div className="px-6 py-6 md:px-8">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="mt-4 h-24 w-full" />
      </div>
    );
  }
  if (!data?.client) {
    return (
      <div className="px-6 py-6 md:px-8">
        <p className="text-sm text-muted-foreground">Client not found.</p>
        <Link href="/clients" className="text-sm text-brand underline">
          Back to clients
        </Link>
      </div>
    );
  }

  const { client, projects, commitments } = data;

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: "Clients", href: "/clients" }, { label: client.name }]}
        title={client.name}
        actions={
          <>
            <Badge variant={client.status === "at-risk" ? "red" : client.status === "churned" ? "gray" : "green"}>
              {client.status}
            </Badge>
            <Badge variant={client.riskScore >= 60 ? "red" : client.riskScore >= 30 ? "amber" : "green"}>
              risk {client.riskScore}
            </Badge>
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="size-4" /> Add Commitment
            </Button>
          </>
        }
      />

      <div className="grid gap-6 px-6 py-6 md:grid-cols-3 md:px-8">
        <div className="space-y-6 md:col-span-2">
          {/* AI summary */}
          <Card className="p-4">
            <div className="mb-2 flex items-center gap-2">
              <Sparkles className="size-4 text-warning" />
              <span className="font-semibold">AI summary</span>
            </div>
            {summaryData ? (
              <p className="text-sm text-foreground/90">{summaryData.summary ?? "No summary available."}</p>
            ) : (
              <div className="space-y-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            )}
          </Card>

          {/* Commitment timeline */}
          <div>
            <p className="mb-2 text-sm font-medium">Commitment timeline ({commitments.length})</p>
            <Card className="divide-y divide-border">
              {commitments.length === 0 && (
                <p className="p-4 text-sm text-muted-foreground">No commitments for this client yet.</p>
              )}
              {commitments.map((c) => (
                <div key={c.id} className="flex items-start justify-between gap-3 p-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">{c.owner}</span>
                      <PriorityBadge priority={c.priority} />
                    </div>
                    <p className="mt-0.5 text-sm text-foreground/80">{c.task}</p>
                    {c.deadline && (
                      <p className="mt-0.5 text-xs text-muted-foreground" title={absoluteTime(c.deadline)}>
                        {relativeTime(c.deadline)}
                      </p>
                    )}
                  </div>
                  <StatusBadge status={c.status} />
                </div>
              ))}
            </Card>
          </div>
        </div>

        {/* Projects */}
        <div>
          <p className="mb-2 text-sm font-medium">Projects ({projects.length})</p>
          <Card className="divide-y divide-border">
            {projects.length === 0 && (
              <p className="p-4 text-sm text-muted-foreground">No projects linked.</p>
            )}
            {projects.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-2 p-3">
                <span className="flex items-center gap-2 text-sm">
                  <FolderGit2 className="size-4 text-muted-foreground" /> {p.name}
                </span>
                <Badge variant={p.status === "delayed" ? "red" : p.status === "completed" ? "green" : "secondary"}>
                  {p.status}
                </Badge>
              </div>
            ))}
          </Card>
        </div>
      </div>

      <AddCommitmentModal open={modalOpen} onClose={() => setModalOpen(false)} onSaved={() => mutate()} />
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import { Loader2, Save, AlertTriangle } from "lucide-react";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { ActionTypeMeta, ApprovalSettingsData, AutoApproveConfig } from "@/lib/types";

interface Resp {
  settings: ApprovalSettingsData;
  actionTypes: ActionTypeMeta[];
}

type Mode = "manual" | "auto" | "always";

function modeOf(cfg?: AutoApproveConfig): Mode {
  if (cfg?.always) return "always";
  if (cfg?.enabled) return "auto";
  return "manual";
}

export default function GovernanceSettingsPage() {
  const { data, isLoading, mutate } = useSWR<Resp>("/api/approval-settings");
  const [draft, setDraft] = useState<ApprovalSettingsData | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (data && !draft) setDraft(structuredClone(data.settings));
  }, [data, draft]);

  function setAction(type: string, cfg: AutoApproveConfig) {
    if (!draft) return;
    setDraft({ ...draft, autoApproveActions: { ...draft.autoApproveActions, [type]: cfg } });
    setSaved(false);
  }

  async function save() {
    if (!draft) return;
    setSaving(true);
    setSaved(false);
    try {
      const res = await fetch("/api/approval-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      if (!res.ok) throw new Error();
      await mutate();
      setSaved(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: "Settings", href: "/settings" }, { label: "Governance" }]}
        title="Governance"
        subtitle="Decide exactly what AI agents may do on their own. Everything defaults to requiring your approval."
      />

      <div className="mx-auto max-w-3xl space-y-5 px-6 py-6 md:px-8">
        {isLoading || !draft || !data ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
        ) : (
          <>
            <Card className="divide-y divide-border">
              {data.actionTypes.map((a) => {
                const cfg = draft.autoApproveActions[a.type];
                const mode = modeOf(cfg);
                return (
                  <div key={a.type} className="p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="max-w-md">
                        <p className="text-sm font-medium">
                          {a.label}
                          {!a.reversible && (
                            <span className="ml-2 inline-flex items-center gap-1 rounded bg-warning/15 px-1.5 py-0.5 text-[10px] font-medium text-warning">
                              <AlertTriangle className="size-3" /> irreversible
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-muted-foreground">{a.description}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {mode === "auto" && (
                          <Input
                            type="number"
                            min={90}
                            max={100}
                            value={cfg?.minConfidence ?? 90}
                            onChange={(e) =>
                              setAction(a.type, { enabled: true, minConfidence: Number(e.target.value) })
                            }
                            className="h-9 w-20"
                            title="Minimum confidence to auto-approve"
                          />
                        )}
                        <Select
                          value={mode}
                          onChange={(e) => {
                            const m = e.target.value as Mode;
                            if (m === "manual") setAction(a.type, { enabled: false });
                            else if (m === "auto") setAction(a.type, { enabled: true, minConfidence: cfg?.minConfidence ?? 90 });
                            else setAction(a.type, { enabled: false, always: true });
                          }}
                          className={cn("h-9 w-auto min-w-[180px]", mode === "always" && "text-danger")}
                        >
                          <option value="manual">Always require approval</option>
                          <option value="auto">Auto-approve if confident</option>
                          <option value="always">Always auto-approve ⚠</option>
                        </Select>
                      </div>
                    </div>
                    {mode === "always" && (
                      <p className="mt-2 text-xs text-danger">
                        ⚠ This agent will perform “{a.label.toLowerCase()}” with no human check. Use with extreme caution.
                      </p>
                    )}
                  </div>
                );
              })}
            </Card>

            <Card className="space-y-4 p-5">
              <div className="space-y-1.5">
                <Label>Approvers (who can approve requests)</Label>
                <Input
                  value={draft.approverUserIds.join(", ")}
                  onChange={(e) =>
                    setDraft({ ...draft, approverUserIds: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })
                  }
                  placeholder="founder"
                />
                <p className="text-xs text-muted-foreground">
                  Comma-separated. (Single-user for now — becomes a team picker once accounts exist.)
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Notify me of pending approvals</Label>
                  <Select
                    value={draft.notifyOnPending ? "on" : "off"}
                    onChange={(e) => setDraft({ ...draft, notifyOnPending: e.target.value === "on" })}
                  >
                    <option value="on">On</option>
                    <option value="off">Off</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Notification channel</Label>
                  <Select
                    value={draft.notifyChannel}
                    onChange={(e) =>
                      setDraft({ ...draft, notifyChannel: e.target.value as ApprovalSettingsData["notifyChannel"] })
                    }
                  >
                    <option value="whatsapp">WhatsApp</option>
                    <option value="email">Email</option>
                    <option value="both">Both</option>
                  </Select>
                </div>
              </div>
            </Card>

            <div className="flex items-center gap-3">
              <Button onClick={save} disabled={saving}>
                {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
                Save governance settings
              </Button>
              {saved && <span className="text-sm text-success">Saved.</span>}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

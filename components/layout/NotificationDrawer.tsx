"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import {
  AlertTriangle,
  Clock,
  Sparkles,
  CheckCircle2,
  Info,
  X,
  BellOff,
  Bell,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { relativeTime } from "@/lib/dates";

interface NotificationRow {
  id: string;
  key: string | null;
  type: string;
  title: string;
  description: string | null;
  linkTo: string | null;
  read: boolean;
  createdAt: string;
}

const TYPE_META: Record<string, { icon: LucideIcon; cls: string }> = {
  critical: { icon: AlertTriangle, cls: "bg-danger/15 text-danger" },
  warning: { icon: Clock, cls: "bg-warning/15 text-warning" },
  ai: { icon: Sparkles, cls: "bg-brand/15 text-brand" },
  success: { icon: CheckCircle2, cls: "bg-success/15 text-success" },
  info: { icon: Info, cls: "bg-brand/15 text-brand" },
};

/**
 * Notifications modal — rendered via a portal to <body> so it escapes the
 * Header's backdrop-blur containing block (which otherwise breaks position:fixed).
 * Centered dialog, top z-index, Escape + backdrop close, body scroll-locked.
 */
export function NotificationDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const { data, mutate } = useSWR<{ notifications: NotificationRow[]; unreadCount: number }>(
    open ? "/api/notifications" : null,
    { refreshInterval: open ? 20000 : 0 },
  );
  const items = data?.notifications ?? [];
  const unread = data?.unreadCount ?? 0;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  async function markAll() {
    await fetch("/api/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "readAll" }),
    });
    mutate();
  }

  async function dismiss(id: string) {
    await fetch(`/api/notifications?id=${id}`, { method: "DELETE" });
    mutate();
  }

  function openItem(n: NotificationRow) {
    if (!n.read) {
      fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "read", id: n.id }),
      }).then(() => mutate());
    }
    if (n.linkTo) {
      onClose();
      router.push(n.linkTo);
    }
  }

  if (!mounted || !open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-start justify-center p-4 pt-[8vh] sm:items-center sm:pt-4">
      <div className="absolute inset-0 bg-black/50 animate-in fade-in" onClick={onClose} aria-hidden />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Notifications"
        className="relative z-10 flex max-h-[80vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl animate-in fade-in zoom-in-95"
      >
        <header className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-brand/15 text-brand">
              <Bell className="size-4" />
            </span>
            <h2 className="text-sm font-semibold">Notifications</h2>
            {unread > 0 && (
              <span className="rounded-full bg-brand/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-brand">
                {unread}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={markAll}
              className="rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              Mark all read
            </button>
            <button
              onClick={onClose}
              className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label="Close notifications"
            >
              <X className="size-4" />
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center text-muted-foreground">
              <BellOff className="size-8 opacity-40" />
              <p className="text-sm">You&apos;re all caught up ✓</p>
            </div>
          ) : (
            items.map((n) => {
              const meta = TYPE_META[n.type] ?? TYPE_META.info;
              const Icon = meta.icon;
              return (
                <div
                  key={n.id}
                  className={cn(
                    "group relative flex gap-3 border-b border-border px-4 py-3 transition-colors last:border-0 hover:bg-muted/40",
                    !n.read && "bg-brand/[0.05]",
                  )}
                >
                  <button onClick={() => openItem(n)} className="flex flex-1 gap-3 text-left">
                    <span className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg", meta.cls)}>
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        {!n.read && <span className="size-1.5 shrink-0 rounded-full bg-brand" />}
                        <span className="truncate text-sm font-medium">{n.title}</span>
                      </span>
                      {n.description && (
                        <span className="mt-0.5 block text-xs text-muted-foreground">{n.description}</span>
                      )}
                      <span className="mt-1 block font-mono text-[11px] text-muted-foreground/70">
                        {relativeTime(n.createdAt)}
                      </span>
                    </span>
                  </button>
                  <button
                    onClick={() => dismiss(n.id)}
                    className="absolute right-2 top-2 flex size-6 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:bg-muted group-hover:opacity-100"
                    aria-label="Dismiss"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

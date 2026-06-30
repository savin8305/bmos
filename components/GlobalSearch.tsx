"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import useSWR from "swr";
import { Search, CheckSquare, Users, Briefcase } from "lucide-react";
import type { Commitment } from "@/lib/types";

interface ClientRow {
  id: string;
  name: string;
  riskScore: number;
}
interface PersonRow {
  name: string;
  commitmentCount: number;
}

/** ⌘K / Ctrl+K global search across commitments, clients, and people. */
export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    const onOpen = () => setOpen(true);
    document.addEventListener("keydown", onKey);
    window.addEventListener("open-command-palette", onOpen);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("open-command-palette", onOpen);
    };
  }, []);

  // Only fetch while open.
  const { data: cData } = useSWR<{ commitments: Commitment[] }>(open ? "/api/commitments" : null);
  const { data: clData } = useSWR<{ clients: ClientRow[] }>(open ? "/api/clients" : null);
  const { data: pData } = useSWR<{ people: PersonRow[] }>(open ? "/api/people" : null);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[12vh]">
      <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} aria-hidden />
      <Command
        label="Global search"
        className="relative z-10 w-full max-w-xl overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-2xl"
      >
        <div className="flex items-center gap-2 border-b border-border px-3">
          <Search className="size-4 text-muted-foreground" />
          <Command.Input
            autoFocus
            placeholder="Search commitments, clients, people…"
            className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          <kbd className="rounded border border-border px-1.5 py-0.5 text-[10px] text-muted-foreground">ESC</kbd>
        </div>
        <Command.List className="max-h-[50vh] overflow-y-auto p-2">
          <Command.Empty className="py-6 text-center text-sm text-muted-foreground">
            No results found.
          </Command.Empty>

          <Command.Group heading="Commitments">
            {(cData?.commitments ?? []).slice(0, 50).map((c) => (
              <Command.Item
                key={c.id}
                value={`${c.owner} ${c.task} ${c.client ?? ""} ${c.project ?? ""} ${c.id}`}
                onSelect={() => go("/dashboard")}
                className="flex items-center gap-2 rounded-md px-2 py-2 text-sm"
              >
                <CheckSquare className="size-4 text-muted-foreground" />
                <span className="truncate">
                  <span className="font-medium">{c.owner}</span> — {c.task}
                </span>
              </Command.Item>
            ))}
          </Command.Group>

          <Command.Group heading="Clients">
            {(clData?.clients ?? []).map((c) => (
              <Command.Item
                key={c.id}
                value={`client ${c.name} ${c.id}`}
                onSelect={() => go(`/clients/${c.id}`)}
                className="flex items-center gap-2 rounded-md px-2 py-2 text-sm"
              >
                <Briefcase className="size-4 text-muted-foreground" />
                <span className="truncate">{c.name}</span>
              </Command.Item>
            ))}
          </Command.Group>

          <Command.Group heading="People">
            {(pData?.people ?? []).map((p) => (
              <Command.Item
                key={p.name}
                value={`person ${p.name}`}
                onSelect={() => go("/dashboard")}
                className="flex items-center gap-2 rounded-md px-2 py-2 text-sm"
              >
                <Users className="size-4 text-muted-foreground" />
                <span className="truncate">{p.name}</span>
                <span className="ml-auto text-xs text-muted-foreground">{p.commitmentCount}</span>
              </Command.Item>
            ))}
          </Command.Group>
        </Command.List>
      </Command>
    </div>
  );
}

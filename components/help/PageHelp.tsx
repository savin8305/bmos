"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { HelpCircle, Sparkles, Users, Target, ListChecks, Lightbulb } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { helpFor } from "@/lib/page-help";

/**
 * The "?" help button shown in the header on every product page. Clicking it
 * opens a curated walkthrough of the CURRENT page — what it is, who it's for,
 * why it matters, and how to use it — resolved from the route via helpFor().
 */
export function PageHelp() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const help = helpFor(pathname);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        title="What is this page? (Help)"
        aria-label="Help: what this page does and how to use it"
      >
        <HelpCircle className="size-[18px]" />
      </button>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={help.title}
        description="What this page does, who it's for, why it matters, and how to use it."
        className="max-w-xl"
      >
        <div className="space-y-4 text-sm">
          <Block icon={<Sparkles className="size-4" />} label="What it is" accent>
            {help.what}
          </Block>
          <Block icon={<Users className="size-4" />} label="Who it's for">{help.who}</Block>
          <Block icon={<Target className="size-4" />} label="Why it matters">{help.why}</Block>

          <div>
            <Label icon={<ListChecks className="size-4" />}>How to use it</Label>
            <ol className="mt-2 space-y-2">
              {help.how.map((step, i) => (
                <li key={i} className="flex gap-2.5">
                  <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-brand/15 font-mono text-[11px] font-semibold text-brand">
                    {i + 1}
                  </span>
                  <span className="text-muted-foreground">{step}</span>
                </li>
              ))}
            </ol>
          </div>

          {help.tip && (
            <div className="flex gap-2.5 rounded-lg border border-border bg-muted/40 p-3">
              <Lightbulb className="size-4 shrink-0 text-amber-500" />
              <p className="text-muted-foreground">
                <span className="font-medium text-foreground">Tip · </span>
                {help.tip}
              </p>
            </div>
          )}
        </div>
      </Dialog>
    </>
  );
}

function Label({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
      {icon}
      {children}
    </div>
  );
}

function Block({
  icon,
  label,
  accent,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  accent?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <Label icon={icon}>{label}</Label>
      <p className={accent ? "mt-1.5 text-foreground" : "mt-1.5 text-muted-foreground"}>{children}</p>
    </div>
  );
}

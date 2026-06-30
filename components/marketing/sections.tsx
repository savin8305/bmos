import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Reveal } from "@/components/marketing/Reveal";
import { cn } from "@/lib/utils";

/** Shared building blocks for the public marketing pages. */

export function MarketingHero({
  eyebrow,
  title,
  highlight,
  subtitle,
  primary,
  secondary,
}: {
  eyebrow?: string;
  title: string;
  highlight?: string;
  subtitle: string;
  primary?: { label: string; href: string };
  secondary?: { label: string; href: string };
}) {
  return (
    <section className="relative overflow-hidden border-b border-border">
      <div className="pointer-events-none absolute inset-0 opacity-70">
        <div className="auth-drift absolute -left-24 -top-24 size-80 rounded-full bg-brand/20 blur-3xl" />
        <div className="auth-drift absolute -right-16 top-10 size-72 rounded-full bg-violet-500/15 blur-3xl" style={{ animationDelay: "4s" }} />
      </div>
      <div className="relative mx-auto max-w-4xl px-5 py-20 text-center md:py-28">
        {eyebrow && (
          <span className="anim-fade-up inline-block rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
            {eyebrow}
          </span>
        )}
        <h1 className="anim-fade-up mt-4 text-4xl font-bold leading-[1.1] tracking-tight md:text-6xl">
          {title} {highlight && <span className="text-gradient-brand">{highlight}</span>}
        </h1>
        <p className="anim-fade-up mx-auto mt-5 max-w-2xl text-lg text-muted-foreground" style={{ animationDelay: "0.1s" }}>
          {subtitle}
        </p>
        {(primary || secondary) && (
          <div className="anim-fade-up mt-8 flex flex-wrap items-center justify-center gap-3" style={{ animationDelay: "0.2s" }}>
            {primary && (
              <Link href={primary.href} className="inline-flex items-center gap-2 rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-brand-foreground transition-opacity hover:opacity-90">
                {primary.label} <ArrowRight className="size-4" />
              </Link>
            )}
            {secondary && (
              <Link href={secondary.href} className="rounded-lg border border-border px-5 py-2.5 text-sm font-semibold transition-colors hover:bg-muted">
                {secondary.label}
              </Link>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

export function Section({
  id,
  eyebrow,
  title,
  subtitle,
  children,
  className,
}: {
  id?: string;
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={cn("mx-auto max-w-6xl px-5 py-16 md:py-20", className)}>
      {(eyebrow || title) && (
        <Reveal className="mx-auto mb-10 max-w-2xl text-center">
          {eyebrow && <p className="text-xs font-semibold uppercase tracking-wider text-brand">{eyebrow}</p>}
          {title && <h2 className="mt-2 text-3xl font-bold tracking-tight md:text-4xl">{title}</h2>}
          {subtitle && <p className="mt-3 text-muted-foreground">{subtitle}</p>}
        </Reveal>
      )}
      {children}
    </section>
  );
}

export function FeatureCard({
  icon,
  title,
  desc,
  delay = 0,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  delay?: number;
}) {
  return (
    <Reveal delay={delay}>
      <div className="h-full rounded-2xl border border-border bg-card p-6 transition-colors hover:border-brand/40">
        <div className="flex size-11 items-center justify-center rounded-xl bg-brand/10 text-brand">{icon}</div>
        <h3 className="mt-4 text-base font-semibold">{title}</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{desc}</p>
      </div>
    </Reveal>
  );
}

export function CTABand({
  title = "Stop letting promises slip.",
  subtitle = "Start free in minutes — or explore the live demo with sample data.",
}: {
  title?: string;
  subtitle?: string;
}) {
  return (
    <section className="border-t border-border">
      <div className="mx-auto max-w-4xl px-5 py-16 text-center md:py-20">
        <Reveal>
          <h2 className="text-3xl font-bold tracking-tight md:text-4xl">{title}</h2>
          <p className="mx-auto mt-3 max-w-xl text-muted-foreground">{subtitle}</p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link href="/signup" className="inline-flex items-center gap-2 rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-brand-foreground transition-opacity hover:opacity-90">
              Start free trial <ArrowRight className="size-4" />
            </Link>
            <Link href="/login" className="rounded-lg border border-border px-5 py-2.5 text-sm font-semibold transition-colors hover:bg-muted">
              Try the live demo
            </Link>
            <Link href="/contact" className="rounded-lg px-5 py-2.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground">
              Talk to sales
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export function StatRow({ stats }: { stats: { value: string; label: string }[] }) {
  return (
    <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
      {stats.map((s, i) => (
        <Reveal key={i} delay={i * 80}>
          <div className="text-center">
            <p className="font-mono text-3xl font-bold text-brand md:text-4xl">{s.value}</p>
            <p className="mt-1 text-sm text-muted-foreground">{s.label}</p>
          </div>
        </Reveal>
      ))}
    </div>
  );
}

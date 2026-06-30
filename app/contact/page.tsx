"use client";

import { useState } from "react";
import { Mail, MessageSquare, MapPin, Loader2, CheckCircle2 } from "lucide-react";
import { MarketingShell } from "@/components/marketing/MarketingShell";
import { MarketingHero, Section } from "@/components/marketing/sections";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export default function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    // Demo form — no backend send wired yet; opens the user's mail client as a fallback.
    setTimeout(() => {
      setBusy(false);
      setSent(true);
      const body = encodeURIComponent(`From: ${name} (${email})\nCompany: ${company}\n\n${message}`);
      window.location.href = `mailto:hello@bizmemory.app?subject=${encodeURIComponent("BizMemory enquiry")}&body=${body}`;
    }, 600);
  }

  return (
    <MarketingShell>
      <MarketingHero
        eyebrow="Contact"
        title="Let's talk about your"
        highlight="business memory."
        subtitle="Questions, a demo for your team, or enterprise governance — we'd love to hear from you."
      />

      <Section>
        <div className="mx-auto grid max-w-5xl gap-10 lg:grid-cols-[1fr_1.2fr]">
          {/* Details */}
          <div className="space-y-5">
            <ContactRow icon={<Mail className="size-5" />} title="Email" value="hello@bizmemory.app" />
            <ContactRow icon={<MessageSquare className="size-5" />} title="Sales" value="Book a demo for your team" />
            <ContactRow icon={<MapPin className="size-5" />} title="Based in" value="India · Remote-first" />
            <div className="rounded-2xl border border-border bg-muted/30 p-5">
              <p className="text-sm font-medium">Prefer to just try it?</p>
              <p className="mt-1 text-sm text-muted-foreground">
                The fastest answer is the product. Start a free trial or open the live demo —
                no call required.
              </p>
            </div>
          </div>

          {/* Form */}
          <div className="rounded-2xl border border-border bg-card p-6">
            {sent ? (
              <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
                <CheckCircle2 className="size-10 text-success" />
                <p className="font-semibold">Thanks — we&apos;ll be in touch.</p>
                <p className="max-w-sm text-sm text-muted-foreground">
                  Your mail client should have opened with your message. If not, email us at
                  hello@bizmemory.app.
                </p>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-sm">
                    <span className="mb-1 block font-medium">Name</span>
                    <Input value={name} onChange={(e) => setName(e.target.value)} required placeholder="Your name" />
                  </label>
                  <label className="block text-sm">
                    <span className="mb-1 block font-medium">Email</span>
                    <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@company.com" />
                  </label>
                </div>
                <label className="block text-sm">
                  <span className="mb-1 block font-medium">Company</span>
                  <Input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Company name" />
                </label>
                <label className="block text-sm">
                  <span className="mb-1 block font-medium">How can we help?</span>
                  <Textarea value={message} onChange={(e) => setMessage(e.target.value)} required placeholder="Tell us about your team and what you're trying to solve…" className="min-h-[120px]" />
                </label>
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy && <Loader2 className="mr-2 size-4 animate-spin" />}
                  Send message
                </Button>
              </form>
            )}
          </div>
        </div>
      </Section>
    </MarketingShell>
  );
}

function ContactRow({ icon, title, value }: { icon: React.ReactNode; title: string; value: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">{icon}</div>
      <div>
        <p className="text-sm font-semibold">{title}</p>
        <p className="text-sm text-muted-foreground">{value}</p>
      </div>
    </div>
  );
}

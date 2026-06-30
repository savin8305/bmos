"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  ArrowRight,
  ArrowLeft,
  Mail,
  Slack as SlackIcon,
  Sparkles,
  Loader2,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const SAMPLE = `Discussed Q3 deliverables. Rahul will send the revised proposal to Acme Corp by Thursday. Priya needs to complete the API integration for Project Phoenix before Friday EOD. Deepak promised the client demo will be ready by 25th June.`;

const STEPS = ["Business", "Connect", "First import", "Done"];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);

  // Step 1
  const [biz, setBiz] = useState({ name: "", type: "IT Services" });
  // Step 3
  const [text, setText] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [found, setFound] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  function saveBiz() {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      localStorage.setItem("bizmemory.account", JSON.stringify({ ...biz, timezone: tz }));
    } catch {
      /* ignore */
    }
  }

  async function extract() {
    if (!text.trim()) return;
    setExtracting(true);
    setError(null);
    try {
      const res = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, sourceType: "meeting" }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Extraction failed.");
      setFound(body.count ?? 0);
      setStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setExtracting(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-6 py-10">
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-bold tracking-tight">Welcome to BizMemory 🧠</h1>
        <p className="mt-1 text-sm text-muted-foreground">Let&apos;s get you set up in a minute.</p>
      </div>

      {/* Stepper */}
      <div className="mb-6 flex items-center justify-center gap-2">
        {STEPS.map((label, i) => (
          <div key={label} className="flex items-center gap-2">
            <div
              className={cn(
                "flex size-7 items-center justify-center rounded-full text-xs font-semibold",
                i < step
                  ? "bg-success text-white"
                  : i === step
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground",
              )}
            >
              {i < step ? <Check className="size-4" /> : i + 1}
            </div>
            {i < STEPS.length - 1 && <div className="h-px w-6 bg-border" />}
          </div>
        ))}
      </div>

      <Card className="p-6">
        {step === 0 && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">Tell us about your business</h2>
            <div className="space-y-1.5">
              <Label>Business name</Label>
              <Input value={biz.name} onChange={(e) => setBiz({ ...biz, name: e.target.value })} placeholder="Acme Inc." />
            </div>
            <div className="space-y-1.5">
              <Label>Business type</Label>
              <Select value={biz.type} onChange={(e) => setBiz({ ...biz, type: e.target.value })}>
                <option>IT Services</option>
                <option>Agency</option>
                <option>Consulting</option>
                <option>Other</option>
              </Select>
            </div>
            <div className="flex justify-end">
              <Button onClick={() => { saveBiz(); setStep(1); }}>
                Continue <ArrowRight className="size-4" />
              </Button>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">Connect your tools (optional)</h2>
            <p className="text-sm text-muted-foreground">
              Connect Gmail or Slack to auto-extract commitments, or skip and do it later.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Button variant="outline" className="h-auto justify-start gap-3 py-3" onClick={() => (window.location.href = "/api/auth/google")}>
                <Mail className="size-5 text-red-500" />
                <span className="text-left">
                  <span className="block font-medium">Connect Gmail</span>
                  <span className="block text-xs text-muted-foreground">Scan emails for commitments</span>
                </span>
              </Button>
              <Button variant="outline" className="h-auto justify-start gap-3 py-3" onClick={() => (window.location.href = "/api/auth/slack")}>
                <SlackIcon className="size-5 text-violet-500" />
                <span className="text-left">
                  <span className="block font-medium">Connect Slack</span>
                  <span className="block text-xs text-muted-foreground">Monitor channels</span>
                </span>
              </Button>
            </div>
            <div className="flex justify-between">
              <Button variant="ghost" onClick={() => setStep(0)}>
                <ArrowLeft className="size-4" /> Back
              </Button>
              <Button onClick={() => setStep(2)}>
                Skip for now <ArrowRight className="size-4" />
              </Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">Try your first extraction</h2>
            <p className="text-sm text-muted-foreground">
              Paste some meeting notes (or use our sample) and watch the AI pull out commitments.
            </p>
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste meeting notes here…"
              className="min-h-[140px]"
            />
            <button onClick={() => setText(SAMPLE)} className="text-sm text-brand underline">
              Use sample notes
            </button>
            {error && <p className="text-sm text-danger">{error}</p>}
            <div className="flex justify-between">
              <Button variant="ghost" onClick={() => setStep(1)}>
                <ArrowLeft className="size-4" /> Back
              </Button>
              <Button onClick={extract} disabled={extracting || !text.trim()}>
                {extracting ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                Extract commitments
              </Button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-success/15 text-success">
              <Check className="size-6" />
            </div>
            <h2 className="text-lg font-semibold">You&apos;re all set!</h2>
            <p className="text-sm text-muted-foreground">
              {found !== null
                ? `We extracted ${found} commitment${found === 1 ? "" : "s"}. They're on your dashboard now.`
                : "Your workspace is ready."}
            </p>
            <Button onClick={() => router.push("/dashboard")}>
              Go to Dashboard <ArrowRight className="size-4" />
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}

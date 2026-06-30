"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AuthExperience } from "@/components/auth/AuthExperience";

export default function SignupPage() {
  const [name, setName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, businessName, email, password }),
      });
      const b = await res.json();
      if (!res.ok) throw new Error(b.error || "Signup failed.");
      window.location.assign("/command-center");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Signup failed.");
      setBusy(false);
    }
  }

  return (
    <AuthExperience title="Start your free trial" subtitle="14 days of full access · no card required">
      <form onSubmit={submit} className="space-y-3">
        <label className="block text-sm">
          <span className="mb-1 block font-medium">Your name</span>
          <Input value={name} onChange={(e) => setName(e.target.value)} required autoFocus placeholder="Rahul Mehta" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium">Business name</span>
          <Input value={businessName} onChange={(e) => setBusinessName(e.target.value)} placeholder="Acme Studios" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium">Email</span>
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@company.com" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium">Password</span>
          <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="At least 8 characters" />
        </label>
        {error && (
          <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">{error}</p>
        )}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy && <Loader2 className="mr-2 size-4 animate-spin" />}
          Create account
        </Button>
      </form>

      <p className="mt-4 text-center text-sm text-muted-foreground lg:text-left">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-brand hover:underline">
          Sign in
        </Link>
      </p>
    </AuthExperience>
  );
}

"use client";

import { useState } from "react";
import { Brain, Loader2, Play, ShieldCheck, Sparkles } from "lucide-react";

/**
 * The advanced animated auth shell. Cinematic SVG hero (sources → memory →
 * commitments) on the left, the form on the right. All motion is GPU-accelerated
 * CSS + SVG/SMIL — zero animation dependencies — and respects prefers-reduced-motion.
 */

const SOURCES = [
  { emoji: "📞", label: "Calls", x: 470, y: 300 },
  { emoji: "💬", label: "WhatsApp", x: 387, y: 448 },
  { emoji: "✉️", label: "Email", x: 213, y: 448 },
  { emoji: "📅", label: "Meetings", x: 130, y: 300 },
  { emoji: "＃", label: "Slack", x: 213, y: 152 },
  { emoji: "📄", label: "Docs", x: 387, y: 152 },
];

const PILLS = [
  { text: "📞 Acme call → 3 commitments", top: "12%", left: "6%", delay: "0.3s" },
  { text: "🔮 Acme · 68% churn risk", top: "30%", right: "4%", delay: "0.9s" },
  { text: "💰 ₹3.2L at risk", top: "66%", left: "3%", delay: "1.5s" },
  { text: "✅ Proposal due Friday", top: "82%", right: "8%", delay: "2.1s" },
] as { text: string; top: string; left?: string; right?: string; delay: string }[];

export function AuthExperience({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="relative flex min-h-screen w-full overflow-hidden bg-[#070b16] text-white">
      {/* LEFT — animated story (desktop) */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden p-10 lg:flex">
        <MeshBackground />

        {/* Brand */}
        <div className="relative z-10 flex items-center gap-2.5">
          <div className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand to-brand/60 shadow-lg shadow-brand/30">
            <Brain className="size-5" />
          </div>
          <div className="leading-tight">
            <p className="text-sm font-semibold tracking-tight">BizMemory</p>
            <p className="text-[10px] text-white/50">Business Memory OS</p>
          </div>
        </div>

        {/* Hero graphic + headline */}
        <div className="relative z-10 -my-4">
          <h1 className="auth-rise text-4xl font-bold leading-[1.1] tracking-tight" style={{ animationDelay: "0.1s" }}>
            Your business,
            <br />
            <span className="text-gradient-brand">remembered.</span>
          </h1>
          <p className="auth-rise mt-3 max-w-sm text-sm leading-relaxed text-white/60" style={{ animationDelay: "0.25s" }}>
            Every call, chat, email and meeting becomes a tracked commitment — and an
            early warning before a promise slips or a client goes cold.
          </p>

          <div className="relative mt-2">
            <HeroGraphic />
            {PILLS.map((p, i) => (
              <div
                key={i}
                className="anim-float auth-rise absolute rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-[11px] font-medium text-white/90 shadow-lg backdrop-blur-md"
                style={{ top: p.top, left: p.left, right: p.right, animationDelay: p.delay }}
              >
                {p.text}
              </div>
            ))}
          </div>
        </div>

        {/* Demo CTA + trust */}
        <div className="relative z-10">
          <DemoButton />
          <p className="mt-4 flex items-center gap-1.5 text-[11px] text-white/40">
            <ShieldCheck className="size-3.5" /> Bank-grade session security · your data stays yours
          </p>
        </div>
      </div>

      {/* RIGHT — form */}
      <div className="relative flex w-full flex-col items-center justify-center bg-background px-6 py-12 text-foreground lg:w-1/2">
        <div className="w-full max-w-sm">
          {/* mobile brand */}
          <div className="mb-8 flex flex-col items-center text-center lg:hidden">
            <div className="flex size-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand to-brand/70 text-white shadow-sm">
              <Brain className="size-6" />
            </div>
          </div>

          <div className="mb-6 text-center lg:text-left">
            <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
          </div>

          {children}

          {/* Demo on mobile (left panel is hidden) */}
          <div className="mt-6 lg:hidden">
            <DemoButton compact />
          </div>
        </div>
      </div>
    </div>
  );
}

function DemoButton({ compact = false }: { compact?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function enterDemo() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/demo", { method: "POST" });
      const b = await res.json();
      if (!res.ok) throw new Error(b.error || "Could not start demo.");
      window.location.assign(b.redirect || "/command-center");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start demo.");
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={enterDemo}
        disabled={busy}
        className={
          compact
            ? "auth-sheen relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:border-brand/50"
            : "auth-sheen group relative flex items-center gap-2.5 overflow-hidden rounded-xl bg-white px-5 py-3 text-sm font-semibold text-[#070b16] shadow-xl transition-transform hover:scale-[1.02]"
        }
      >
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4 fill-current" />}
        Enter the live demo
        {!compact && <Sparkles className="size-4 text-brand" />}
      </button>
      <p className={compact ? "mt-2 text-center text-[11px] text-muted-foreground" : "mt-2 text-[11px] text-white/40"}>
        No signup needed · <span className="font-mono">demo@bizmemory.app</span> · <span className="font-mono">demo1234</span>
      </p>
      {error && <p className="mt-1 text-[11px] text-danger">{error}</p>}
    </div>
  );
}

function MeshBackground() {
  return (
    <>
      <div className="pointer-events-none absolute inset-0 opacity-90">
        <div className="auth-drift absolute -left-20 top-10 size-72 rounded-full bg-brand/30 blur-3xl" />
        <div className="auth-drift absolute right-0 top-1/3 size-80 rounded-full bg-violet-500/25 blur-3xl" style={{ animationDelay: "3s" }} />
        <div className="auth-drift absolute bottom-0 left-1/4 size-72 rounded-full bg-sky-500/20 blur-3xl" style={{ animationDelay: "6s" }} />
      </div>
      {/* subtle dot grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.15]"
        style={{
          backgroundImage: "radial-gradient(rgba(255,255,255,0.5) 1px, transparent 1px)",
          backgroundSize: "26px 26px",
        }}
      />
    </>
  );
}

function HeroGraphic() {
  const cx = 300;
  const cy = 300;
  return (
    <svg viewBox="0 0 600 600" className="mx-auto mt-2 w-full max-w-[420px]" aria-hidden>
      <defs>
        <radialGradient id="coreGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#a5b4fc" />
          <stop offset="55%" stopColor="#6366f1" />
          <stop offset="100%" stopColor="#4338ca" />
        </radialGradient>
        <linearGradient id="edgeGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#6366f1" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#a5b4fc" stopOpacity="0.9" />
        </linearGradient>
        <filter id="soft" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
      </defs>

      {/* rotating orbit ring */}
      <g>
        <animateTransform attributeName="transform" type="rotate" from={`0 ${cx} ${cy}`} to={`360 ${cx} ${cy}`} dur="60s" repeatCount="indefinite" />
        <circle cx={cx} cy={cy} r="205" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="1" strokeDasharray="2 10" />
        <circle cx={cx} cy={cy - 205} r="3" fill="#a5b4fc" />
        <circle cx={cx + 178} cy={cy + 102} r="2.5" fill="#7dd3fc" />
        <circle cx={cx - 178} cy={cy + 102} r="2.5" fill="#c4b5fd" />
      </g>

      {/* edges (drawn + flowing) */}
      {SOURCES.map((s, i) => {
        const d = `M ${s.x} ${s.y} Q ${(s.x + cx) / 2 + (cy - s.y) * 0.12} ${(s.y + cy) / 2 + (s.x - cx) * 0.12} ${cx} ${cy}`;
        return (
          <g key={`edge-${i}`}>
            <path id={`edge-${i}`} d={d} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="1.5" />
            <path
              d={d}
              fill="none"
              stroke="url(#edgeGrad)"
              strokeWidth="2"
              className="svg-edge"
              style={{ animationDelay: `${i * 0.3}s` }}
            />
            {/* particle flowing toward the core */}
            <circle r="3.2" fill="#c7d2fe">
              <animateMotion dur={`${2.6 + i * 0.25}s`} repeatCount="indefinite" rotate="auto">
                <mpath href={`#edge-${i}`} />
              </animateMotion>
            </circle>
          </g>
        );
      })}

      {/* source nodes */}
      {SOURCES.map((s, i) => (
        <g key={`src-${i}`} className="svg-node" style={{ animationDelay: `${i * 0.5}s` }}>
          <circle cx={s.x} cy={s.y} r="24" fill="#0f172a" stroke="rgba(255,255,255,0.18)" strokeWidth="1.5" />
          <text x={s.x} y={s.y} textAnchor="middle" dominantBaseline="central" fontSize="20">
            {s.emoji}
          </text>
          <text x={s.x} y={s.y + 38} textAnchor="middle" fontSize="11" fill="rgba(255,255,255,0.5)">
            {s.label}
          </text>
        </g>
      ))}

      {/* core: pulsing rings + glowing memory */}
      <circle cx={cx} cy={cy} r="52" fill="#6366f1" opacity="0.18" className="auth-ring" />
      <circle cx={cx} cy={cy} r="52" fill="#6366f1" opacity="0.18" className="auth-ring" style={{ animationDelay: "1.7s" }} />
      <circle cx={cx} cy={cy} r="60" fill="url(#coreGlow)" opacity="0.45" filter="url(#soft)" />
      <circle cx={cx} cy={cy} r="46" fill="url(#coreGlow)" />
      <text x={cx} y={cy} textAnchor="middle" dominantBaseline="central" fontSize="34">
        🧠
      </text>

      {/* output: tracked commitment */}
      <g>
        <line x1={cx} y1={cy + 46} x2={cx} y2={cy + 120} stroke="rgba(16,185,129,0.5)" strokeWidth="2" className="svg-edge" />
        <circle cx={cx} cy={cy + 140} r="26" fill="#064e3b" stroke="#10b981" strokeWidth="1.5" />
        <text x={cx} y={cy + 140} textAnchor="middle" dominantBaseline="central" fontSize="20">
          ✅
        </text>
        <text x={cx} y={cy + 182} textAnchor="middle" fontSize="11" fill="rgba(255,255,255,0.55)">
          Commitments tracked
        </text>
      </g>
    </svg>
  );
}

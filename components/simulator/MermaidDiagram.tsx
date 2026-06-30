"use client";

import { useEffect, useId, useState } from "react";
import { useTheme } from "next-themes";

/**
 * Renders a Mermaid diagram from source.
 *
 * Mermaid touches `document`, so it is imported lazily inside an effect (never
 * during SSR). If the model emits invalid Mermaid — or the package can't load —
 * we fall back to showing the diagram source instead of crashing the page.
 */
export function MermaidDiagram({ code, className }: { code: string; className?: string }) {
  const rawId = useId();
  const id = "mmd" + rawId.replace(/[^a-zA-Z0-9]/g, "");
  const { resolvedTheme } = useTheme();
  const [svg, setSvg] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const source = (code || "").trim();
    if (!source) {
      setFailed(true);
      return;
    }
    setFailed(false);
    setSvg(null);

    (async () => {
      try {
        const mermaid = (await import("mermaid")).default;
        mermaid.initialize({
          startOnLoad: false,
          theme: resolvedTheme === "dark" ? "dark" : "default",
          securityLevel: "loose",
          flowchart: { useMaxWidth: true, htmlLabels: true, curve: "basis" },
          fontFamily: "var(--font-inter), ui-sans-serif, system-ui, sans-serif",
        });
        const { svg } = await mermaid.render(`${id}-svg`, source);
        if (!cancelled) setSvg(svg);
      } catch (err) {
        console.error("[mermaid] render failed:", err);
        if (!cancelled) setFailed(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [code, id, resolvedTheme]);

  if (failed) {
    return (
      <pre className="overflow-x-auto rounded-lg border border-border bg-muted/40 p-4 text-xs leading-relaxed text-muted-foreground">
        {(code || "").trim() || "No diagram was generated."}
      </pre>
    );
  }

  if (!svg) {
    return (
      <div className="flex h-40 items-center justify-center rounded-lg border border-dashed border-border text-sm text-muted-foreground">
        Rendering diagram…
      </div>
    );
  }

  return (
    <div
      className={className ?? "flex justify-center overflow-x-auto [&_svg]:h-auto [&_svg]:max-w-full"}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

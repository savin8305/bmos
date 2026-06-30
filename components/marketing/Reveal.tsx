"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** Reveals children on scroll-into-view (vanilla IntersectionObserver, no deps). */
export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.15, rootMargin: "0px 0px -10% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className={cn("reveal", visible && "in", className)} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

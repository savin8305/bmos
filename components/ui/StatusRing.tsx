import { cn } from "@/lib/utils";

/**
 * The signature "Calm Intelligence" element: a colored ring around any entity
 * (avatar, icon, dot) that encodes its health at a glance. Learn it once, read
 * the whole product instantly.
 */
export type RingStatus = "healthy" | "warning" | "critical" | "idle" | "info";

const RING_CLASS: Record<RingStatus, string> = {
  healthy: "ring-success",
  warning: "ring-warning",
  critical: "ring-danger",
  idle: "ring-muted-foreground/50",
  info: "ring-brand",
};

export function StatusRing({
  status,
  pulse,
  className,
  children,
}: {
  status: RingStatus;
  /** Critical rings pulse to draw the eye. Ignored for non-critical statuses. */
  pulse?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full ring-2 ring-offset-2 ring-offset-background",
        RING_CLASS[status],
        pulse && status === "critical" && "animate-pulse-ring",
        className,
      )}
    >
      {children}
    </span>
  );
}

import { cn } from "@/lib/utils";
import { StatusRing, type RingStatus } from "@/components/ui/StatusRing";

/** Initials + a deterministic background color, optionally wrapped in a StatusRing. */

const SIZES = {
  sm: { box: "size-7", text: "text-[11px]" },
  md: { box: "size-9", text: "text-xs" },
  lg: { box: "size-12", text: "text-sm" },
} as const;

// Calm, distinct palette — picked deterministically from the name.
const PALETTE = ["#6366F1", "#0EA5E9", "#8B5CF6", "#10B981", "#F59E0B", "#EC4899", "#14B8A6"];

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function colorOf(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) | 0;
  return PALETTE[Math.abs(hash) % PALETTE.length];
}

export function Avatar({
  name,
  image,
  size = "md",
  status,
  pulse,
  className,
}: {
  name: string;
  image?: string | null;
  size?: keyof typeof SIZES;
  status?: RingStatus;
  pulse?: boolean;
  className?: string;
}) {
  const s = SIZES[size];
  const inner = image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={image}
      alt={name}
      className={cn("rounded-full object-cover", s.box, className)}
    />
  ) : (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-full font-semibold text-white",
        s.box,
        s.text,
        className,
      )}
      style={{ backgroundColor: colorOf(name) }}
      aria-hidden
    >
      {initialsOf(name)}
    </span>
  );

  if (!status) return inner;
  return (
    <StatusRing status={status} pulse={pulse}>
      {inner}
    </StatusRing>
  );
}

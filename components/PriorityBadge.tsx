import { Badge } from "@/components/ui/badge";
import type { Priority, Confidence } from "@/lib/types";

const PRIORITY_MAP: Record<Priority, { variant: "red" | "amber" | "green"; label: string }> = {
  high: { variant: "red", label: "High" },
  medium: { variant: "amber", label: "Medium" },
  low: { variant: "green", label: "Low" },
};

export function PriorityBadge({ priority }: { priority: Priority }) {
  const { variant, label } = PRIORITY_MAP[priority] ?? PRIORITY_MAP.medium;
  return <Badge variant={variant}>{label}</Badge>;
}

export function ConfidenceBadge({ confidence }: { confidence: Confidence | null }) {
  if (!confidence) return null;
  return (
    <Badge variant="outline" className="font-normal">
      {confidence} confidence
    </Badge>
  );
}

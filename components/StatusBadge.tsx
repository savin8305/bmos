import { Badge } from "@/components/ui/badge";
import type { Status } from "@/lib/types";

const MAP: Record<Status, { variant: "blue" | "red" | "green" | "gray"; label: string }> = {
  open: { variant: "blue", label: "Open" },
  overdue: { variant: "red", label: "Overdue" },
  done: { variant: "green", label: "Done" },
  cancelled: { variant: "gray", label: "Cancelled" },
};

export function StatusBadge({ status }: { status: Status }) {
  const { variant, label } = MAP[status] ?? MAP.open;
  return <Badge variant={variant}>{label}</Badge>;
}

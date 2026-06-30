import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/**
 * The KPI card used across the product. Number rendered in JetBrains Mono so
 * data reads as intentional. One shadow level, no gradients.
 */

type Trend = "up" | "down" | "neutral";
type Tone = "default" | "success" | "warning" | "danger" | "brand";

const TONE_ICON: Record<Tone, string> = {
  default: "bg-muted text-muted-foreground",
  success: "bg-success/15 text-success",
  warning: "bg-warning/15 text-warning",
  danger: "bg-danger/15 text-danger",
  brand: "bg-brand/15 text-brand",
};

export function MetricCard({
  label,
  value,
  change,
  trend = "neutral",
  icon,
  tone = "default",
  /** When true, an upward trend is bad (e.g. "Overdue") and colored red. */
  invertTrend = false,
  loading,
  className,
}: {
  label: string;
  value: string | number;
  change?: string;
  trend?: Trend;
  icon?: React.ReactNode;
  tone?: Tone;
  invertTrend?: boolean;
  loading?: boolean;
  className?: string;
}) {
  if (loading) {
    return (
      <Card className={cn("p-4", className)}>
        <Skeleton className="h-4 w-20" />
        <Skeleton className="mt-3 h-8 w-16" />
        <Skeleton className="mt-2 h-3 w-24" />
      </Card>
    );
  }

  const good = trend === "neutral" ? "neutral" : invertTrend ? (trend === "up" ? "down" : "up") : trend;
  const trendColor =
    good === "up" ? "text-success" : good === "down" ? "text-danger" : "text-muted-foreground";
  const TrendIcon = trend === "up" ? ArrowUpRight : trend === "down" ? ArrowDownRight : Minus;

  return (
    <Card className={cn("flex items-start justify-between gap-3 p-4", className)}>
      <div className="min-w-0">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <p className="mt-1.5 font-mono text-2xl font-bold leading-none tracking-tight">{value}</p>
        {change && (
          <p className={cn("mt-2 inline-flex items-center gap-1 text-xs font-medium", trendColor)}>
            <TrendIcon className="size-3.5" />
            {change}
          </p>
        )}
      </div>
      {icon && (
        <div className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", TONE_ICON[tone])}>
          {icon}
        </div>
      )}
    </Card>
  );
}

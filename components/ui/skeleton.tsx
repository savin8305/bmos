import { cn } from "@/lib/utils";

/** Loading placeholder with a left-to-right shimmer (falls back to pulse if
 *  reduced-motion is on, via the global media query). */
function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("skeleton-shimmer rounded-md", className)} {...props} />;
}

export { Skeleton };
